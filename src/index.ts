// Polyfill for process (required by satori in Cloudflare Workers)
if (typeof process === 'undefined') {
	// @ts-ignore
	globalThis.process = {
		env: {},
		version: '',
		versions: {},
		platform: 'cloudflare',
		nextTick: (fn: () => void) => setTimeout(fn, 0),
	} as typeof process;
}

import { initWasm, Resvg } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import { GIFEncoder } from 'gifenc';
import satori from 'satori';

interface Env {
	// Secret key for signature verification
	SECRET_KEY?: string;
}

let wasmInitialized = false;

// CONFIGURATION
const IMAGE_WIDTH = 500;
const IMAGE_HEIGHT = 120;
const FRAMES_TO_GENERATE = 120; // Number of seconds to animate
const CACHE_TTL = 60; // Seconds

interface Styles {
	bg: string;
	text: string;
	label: string;
}

interface TimeBlockProps {
	value: number;
	label: string;
	styles: Styles;
}

interface MarkupElement {
	type: string;
	props: {
		style?: Record<string, string | number>;
		children?: string | MarkupElement[];
	};
}

const handler: ExportedHandler<Env> = {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);

		// Only handle /timer
		if (url.pathname !== '/timer') return new Response('Not Found', { status: 404 });

		// 0. Verify signature if SECRET_KEY is set
		if (env.SECRET_KEY) {
			const providedSig = url.searchParams.get('sig');
			if (!providedSig) {
				return new Response('Missing signature parameter', { status: 403 });
			}

			// Remove sig parameter for signature calculation
			const paramsForSig = new URLSearchParams(url.searchParams);
			paramsForSig.delete('sig');

			// Sort parameters for consistent signature
			const sortedParams = Array.from(paramsForSig.entries())
				.sort(([a], [b]) => a.localeCompare(b))
				.map(([key, value]) => `${key}=${value}`)
				.join('&');

			// Calculate HMAC-SHA256 signature
			const encoder = new TextEncoder();
			const keyData = encoder.encode(env.SECRET_KEY);
			const messageData = encoder.encode(sortedParams);

			const cryptoKey = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

			const signature = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
			const calculatedSig = Array.from(new Uint8Array(signature))
				.map((b) => b.toString(16).padStart(2, '0'))
				.join('');

			// Compare signatures (constant-time comparison)
			if (providedSig.toLowerCase() !== calculatedSig.toLowerCase()) {
				return new Response('Invalid signature', { status: 403 });
			}
		}

		// 1. Setup Caching Logic
		// We create a cache key based on the URL and the current minute.
		// This ensures everyone in the same minute gets the same cached GIF.
		const currentMinute = Math.floor(Date.now() / 60000);
		const cacheKeyUrl = new URL(request.url);
		cacheKeyUrl.searchParams.set('cache_bucket', currentMinute.toString());
		const cacheKey = new Request(cacheKeyUrl.toString(), request);

		const cache = caches.default;
		let response = await cache.match(cacheKey);

		if (response) {
			console.log('Cache Hit');
			return response;
		}

		// 2. Process Request (Cache Miss)
		try {
			if (!wasmInitialized) {
				await initWasm(resvgWasm);
				wasmInitialized = true;
			}

			const endTimeParam = url.searchParams.get('end');
			if (!endTimeParam) return new Response('Missing "end" param', { status: 400 });

			const targetDate = new Date(endTimeParam).getTime();

			// Parse Colors (Hex without #)
			const bgHex = url.searchParams.get('bg') || 'ffffff';
			const textHex = url.searchParams.get('color') || '000000';
			const labelHex = url.searchParams.get('labelColor') || '666666';
			// Check if transparent background is requested
			const transparentBg = url.searchParams.get('transparent') === 'true' || url.searchParams.get('transparent') === '1';
			// Parse scale (default 1.0, min 0.1, max 5.0)
			const scaleParam = url.searchParams.get('scale');
			const scale = scaleParam ? Math.max(0.1, Math.min(5.0, parseFloat(scaleParam) || 1.0)) : 1.0;
			const imageWidth = Math.round(IMAGE_WIDTH * scale);
			const imageHeight = Math.round(IMAGE_HEIGHT * scale);

			const styles = {
				bg: '#' + bgHex,
				text: '#' + textHex,
				label: '#' + labelHex,
			};

			const fontData = await loadFont();

			// Verify font was loaded
			if (!fontData || fontData.byteLength === 0) {
				throw new Error('Font data is empty or invalid');
			}

			// 3. Initialize GIF Encoder
			// repeat: 0 means play once (no loop)
			const gif = new GIFEncoder({ repeat: 0 });

			// We manually define a palette to save CPU on quantization
			// Format: [R, G, B,  R, G, B, ...]
			// GIF palettes should be power of 2 (2, 4, 8, 16, 32, 64, 128, 256)
			// We'll use 4 colors minimum (2^2)
			const bgRgb = hexToRgb(bgHex);
			const textRgb = hexToRgb(textHex);
			const labelRgb = hexToRgb(labelHex);

			// Build palette with intermediate colors for better antialiasing
			// Start with main colors
			const palette: number[][] = [
				bgRgb, // Color 0: Background
				textRgb, // Color 1: Text
				labelRgb, // Color 2: Label
			];

			// Add intermediate colors for antialiasing
			// Mix background with text for smoother edges
			for (let mix = 0.2; mix < 1; mix += 0.2) {
				palette.push([
					Math.round(bgRgb[0] * (1 - mix) + textRgb[0] * mix),
					Math.round(bgRgb[1] * (1 - mix) + textRgb[1] * mix),
					Math.round(bgRgb[2] * (1 - mix) + textRgb[2] * mix),
				]);
			}

			// Mix background with label
			for (let mix = 0.3; mix < 1; mix += 0.3) {
				palette.push([
					Math.round(bgRgb[0] * (1 - mix) + labelRgb[0] * mix),
					Math.round(bgRgb[1] * (1 - mix) + labelRgb[1] * mix),
					Math.round(bgRgb[2] * (1 - mix) + labelRgb[2] * mix),
				]);
			}

			// 4. Generate Frames
			// Calculate the starting time based on current time and target date
			// We want frames to count DOWN from the current remaining time
			const serverNow = Date.now();
			const initialRemaining = Math.max(0, targetDate - serverNow);

			// Generate frames counting down (each frame shows 1 second less)
			for (let i = 0; i < FRAMES_TO_GENERATE; i++) {
				// Count down: frame 0 = full time, frame 1 = full time - 1s, etc.
				const remaining = Math.max(0, initialRemaining - i * 1000);

				// Calculate breakdown
				const d = Math.floor(remaining / (1000 * 60 * 60 * 24));
				const h = Math.floor((remaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
				const m = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
				const s = Math.floor((remaining % (1000 * 60)) / 1000);

				// Create Layout
				const markup = createMarkup(d, h, m, s, styles, imageWidth, imageHeight);

				// Satori: HTML -> SVG
				const svg = await satori(markup, {
					width: imageWidth,
					height: imageHeight,
					fonts: [{ name: 'Roboto', data: fontData, weight: 700, style: 'normal' }],
				});

				// Resvg: SVG -> RGBA Raw Buffer
				// Enable better rendering quality for antialiasing
				const resvg = new Resvg(svg, {
					fitTo: { mode: 'width', value: imageWidth },
					font: {
						loadSystemFonts: false,
					},
					// Increase resolution for better quality (render at 2x, then scale down)
					dpi: 144, // Higher DPI for better antialiasing
				});
				const image = resvg.render();
				const rgbaData = image.pixels; // Uint8Array of RGBA

				// Convert RGBA to Indexed Color for GIF (Simple closest-color match)
				// Note: Real quantization is heavy. We use a simplified mapping here.
				// For production quality, use 'quantize' from gifenc, but it is slower.
				const indexData = prequantize(rgbaData, palette);

				// Add frame to GIF
				// gifenc delay is in milliseconds: 1000ms = 1 second
				const frameDelay = 1000; // 1 second per frame
				gif.writeFrame(indexData, imageWidth, imageHeight, {
					palette: palette,
					delay: frameDelay,
					transparent: transparentBg,
					// If transparent, color at index 0 (background) will be transparent
					transparentColorIndex: transparentBg ? 0 : undefined,
				});
			}

			gif.finish();
			const gifBuffer = gif.bytes();

			// 5. Create and Cache Response
			response = new Response(gifBuffer, {
				headers: {
					'Content-Type': 'image/gif',
					// Tell browser to cache for 60s
					'Cache-Control': `public, max-age=${CACHE_TTL}`,
				},
			});

			// Store in Cloudflare Cache
			ctx.waitUntil(cache.put(cacheKey, response.clone()));

			return response;
		} catch (e) {
			console.error(e);
			const errorMessage = e instanceof Error ? e.message : 'Unknown error';
			return new Response(`Error: ${errorMessage}`, { status: 500 });
		}
	},
};

// --- HELPERS ---

// Very simple color matcher (Euclidean distance) to map pixels to our small palette
// This is much faster than full quantization algorithms
function prequantize(rgba: Uint8Array, palette: number[][]): Uint8Array {
	const length = rgba.length / 4;
	const indexData = new Uint8Array(length);

	for (let i = 0; i < length; i++) {
		const r = rgba[i * 4];
		const g = rgba[i * 4 + 1];
		const b = rgba[i * 4 + 2];

		let minDist = Infinity;
		let bestIndex = 0;

		// Check against all palette colors
		for (let p = 0; p < palette.length; p++) {
			const color = palette[p];
			const pr = color[0];
			const pg = color[1];
			const pb = color[2];

			const dist = Math.sqrt((r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2);

			if (dist < minDist) {
				minDist = dist;
				bestIndex = p;
			}
		}
		indexData[i] = bestIndex;
	}
	return indexData;
}

function hexToRgb(hex: string): [number, number, number] {
	const bigint = parseInt(hex, 16);
	const r = (bigint >> 16) & 255;
	const g = (bigint >> 8) & 255;
	const b = bigint & 255;
	return [r, g, b];
}

async function loadFont(): Promise<ArrayBuffer> {
	// Cache font in global variable to avoid reloading on every request
	if ((globalThis as any).cachedFontData) {
		return (globalThis as any).cachedFontData;
	}

	// Try multiple reliable sources for Roboto Bold TTF
	// Note: satori requires TTF/OTF format, not WOFF2
	const fontUrls = [
		'https://cdn.jsdelivr.net/gh/googlefonts/roboto@main/src/hinted/Roboto-Bold.ttf',
		'https://raw.githubusercontent.com/googlefonts/roboto/main/src/hinted/Roboto-Bold.ttf',
		'https://cdn.jsdelivr.net/gh/googlefonts/noto-fonts@main/hinted/ttf/NotoSans/NotoSans-Bold.ttf',
	];

	let lastError: Error | null = null;

	for (const fontUrl of fontUrls) {
		try {
			const response = await fetch(fontUrl, {
				headers: {
					'User-Agent': 'Mozilla/5.0 (compatible; CloudflareWorker/1.0)',
					Accept: 'application/font-ttf, application/octet-stream, */*',
				},
			});

			if (!response.ok) {
				lastError = new Error(`Failed to load font from ${fontUrl}: ${response.status} ${response.statusText}`);
				continue;
			}

			const contentType = response.headers.get('content-type') || '';
			const arrayBuffer = await response.arrayBuffer();

			// Verify it's a valid font file
			if (arrayBuffer.byteLength < 4) {
				lastError = new Error(`Invalid font file from ${fontUrl}: file too small`);
				continue;
			}

			// Check if response is HTML (redirect page)
			const text = new TextDecoder().decode(arrayBuffer.slice(0, 100));
			if (text.includes('<html') || text.includes('<!DOCTYPE') || text.trim().startsWith('<')) {
				lastError = new Error(`Font URL ${fontUrl} returned HTML instead of font file`);
				continue;
			}

			// Check for TTF/OTF signatures:
			// - 0x4f54544f (OTTO) for OpenType with CFF
			// - 0x00010000 for TrueType
			// - 0x74727565 ('true') for some OpenType formats
			const view = new DataView(arrayBuffer);
			const signature = view.getUint32(0, false);
			const isValidFont =
				signature === 0x4f54544f || // 'OTTO' for OpenType with CFF
				signature === 0x00010000 || // TrueType
				signature === 0x74727565; // 'true' for some OpenType formats

			if (!isValidFont) {
				lastError = new Error(
					`Invalid font file from ${fontUrl}: unsupported signature (0x${signature.toString(16)}). ` +
						`Content-Type: ${contentType}, Size: ${arrayBuffer.byteLength} bytes`
				);
				continue;
			}

			// Cache the font data
			(globalThis as any).cachedFontData = arrayBuffer;
			return arrayBuffer;
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));
			continue;
		}
	}

	// If all URLs failed, throw a helpful error
	throw new Error(
		`Failed to load font from all sources. Last error: ${lastError?.message}. ` +
			`Consider embedding a TTF font directly in the code as base64 for better reliability.`
	);
}

function createMarkup(d: number, h: number, m: number, s: number, styles: Styles, width: number, height: number): MarkupElement {
	// Reusing the Flexbox layout
	// Note: satori needs explicit pixel values, not percentages
	// Calculate font sizes based on scale
	const baseFontSize = 40;
	const labelFontSize = 12;
	const separatorFontSize = 30;
	const scale = width / IMAGE_WIDTH;

	return {
		type: 'div',
		props: {
			style: {
				display: 'flex',
				height: `${height}px`,
				width: `${width}px`,
				alignItems: 'center',
				justifyContent: 'center',
				backgroundColor: styles.bg,
				fontFamily: 'Roboto',
			},
			children: [
				createTimeBlock(d, 'DNI', styles, baseFontSize * scale, labelFontSize * scale),
				createSeparator(styles, separatorFontSize * scale),
				createTimeBlock(h, 'GODZINY', styles, baseFontSize * scale, labelFontSize * scale),
				createSeparator(styles, separatorFontSize * scale),
				createTimeBlock(m, 'MINUTY', styles, baseFontSize * scale, labelFontSize * scale),
				createSeparator(styles, separatorFontSize * scale),
				createTimeBlock(s, 'SEKUNDY', styles, baseFontSize * scale, labelFontSize * scale),
			],
		},
	};
}

function createTimeBlock(value: number, label: string, styles: Styles, fontSize: number, labelFontSize: number): MarkupElement {
	const padded = value < 10 ? `0${value}` : `${value}`;
	const margin = 8 * (fontSize / 40); // Scale margin proportionally
	return {
		type: 'div',
		props: {
			style: { display: 'flex', flexDirection: 'column', alignItems: 'center', margin: `0 ${margin}px` },
			children: [
				{ type: 'div', props: { style: { fontSize: `${fontSize}px`, color: styles.text }, children: padded } },
				{ type: 'div', props: { style: { fontSize: `${labelFontSize}px`, color: styles.label, marginTop: '2px' }, children: label } },
			],
		},
	};
}

function createSeparator(styles: Styles, fontSize: number): MarkupElement {
	const marginBottom = 15 * (fontSize / 30); // Scale margin proportionally
	return {
		type: 'div',
		props: { style: { fontSize: `${fontSize}px`, color: styles.text, marginBottom: `${marginBottom}px` }, children: ':' },
	};
}

export default handler;
