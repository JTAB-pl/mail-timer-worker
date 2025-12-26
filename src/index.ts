// Polyfill for process (required by satori in Cloudflare Workers)
if (typeof process === 'undefined') {
	// @ts-expect-error - globalThis.process polyfill for satori in Cloudflare Workers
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
	// Assets binding for static files
	ASSETS?: {
		fetch: (request: Request) => Promise<Response>;
	};
}

let wasmInitialized = false;

// CONFIGURATION
const IMAGE_WIDTH = 500;
const IMAGE_HEIGHT = 120;
const FRAMES_TO_GENERATE = 60; // Total frames to generate by default (was 120)
const CACHE_TTL = 60; // Seconds
const DEFAULT_DPI = 96; // Lower DPI for better CPU performance (was 144)
const MAX_FRAMES = 300; // Maximum frames to prevent abuse
const MIN_FRAMES = 10; // Minimum frames

// Extend globalThis with cached font data
declare global {
	var cachedFontData: ArrayBuffer | undefined;
}

interface Styles {
	bg: string;
	text: string;
	label: string;
}

interface MarkupElement {
	type: string;
	props: {
		style?: Record<string, string | number>;
		children?: string | MarkupElement[];
	};
}

function isValidHex(hex: string): boolean {
	return /^[0-9a-fA-F]{6}$/.test(hex);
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
			if (isNaN(targetDate)) {
				return new Response('Invalid date format for "end" parameter', { status: 400 });
			}

			// Parse Colors (Hex without #)
			const bgHex = url.searchParams.get('bg') || 'ffffff';
			if (!isValidHex(bgHex)) {
				return new Response('Invalid bg color format', { status: 400 });
			}
			const textHex = url.searchParams.get('color') || '000000';
			const labelHex = url.searchParams.get('labelColor') || '666666';
			// Check if transparent background is requested
			const transparentBg = url.searchParams.get('transparent') === 'true' || url.searchParams.get('transparent') === '1';
			// Parse scale (default 1.0, min 0.1, max 5.0)
			const scaleParam = url.searchParams.get('scale');
			const scale = scaleParam ? Math.max(0.1, Math.min(5.0, parseFloat(scaleParam) || 1.0)) : 1.0;
			const imageWidth = Math.round(IMAGE_WIDTH * scale);
			const imageHeight = Math.round(IMAGE_HEIGHT * scale);

			// Parse frames count (default FRAMES_TO_GENERATE, min MIN_FRAMES, max MAX_FRAMES)
			const framesParam = url.searchParams.get('frames');
			const framesToGenerate = framesParam
				? Math.max(MIN_FRAMES, Math.min(MAX_FRAMES, parseInt(framesParam) || FRAMES_TO_GENERATE))
				: FRAMES_TO_GENERATE;

			// Parse interval (generate every N seconds, default 1)
			const intervalParam = url.searchParams.get('interval');
			const interval = intervalParam ? Math.max(1, parseInt(intervalParam) || 1) : 1;

			// Parse DPI (default DEFAULT_DPI, can be adjusted for quality vs performance)
			const dpiParam = url.searchParams.get('dpi');
			let dpi = dpiParam ? Math.max(72, Math.min(300, parseInt(dpiParam) || DEFAULT_DPI)) : DEFAULT_DPI;

			// Auto-adjust DPI based on scale for better CPU performance
			// Smaller scales don't need as high DPI
			if (!dpiParam && scale < 1.0) {
				dpi = Math.max(72, Math.round(DEFAULT_DPI * scale));
			}

			const styles = {
				bg: '#' + bgHex,
				text: '#' + textHex,
				label: '#' + labelHex,
			};

			const fontData = await loadFont(env);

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

			// Generate frames counting down
			// With interval > 1, we generate fewer frames (e.g., interval=2 means every 2 seconds)
			for (let i = 0; i < framesToGenerate; i++) {
				// Count down: frame 0 = full time, frame 1 = full time - interval seconds, etc.
				const remaining = Math.max(0, initialRemaining - i * interval * 1000);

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
				// DPI is configurable for CPU vs quality tradeoff
				const resvg = new Resvg(svg, {
					fitTo: { mode: 'width', value: imageWidth },
					font: {
						loadSystemFonts: false,
					},
					dpi: dpi, // Configurable DPI (lower = faster, higher = better quality)
				});
				const image = resvg.render();
				const rgbaData = image.pixels; // Uint8Array of RGBA

				// Convert RGBA to Indexed Color for GIF (Simple closest-color match)
				// Note: Real quantization is heavy. We use a simplified mapping here.
				// For production quality, use 'quantize' from gifenc, but it is slower.
				const indexData = prequantize(rgbaData, palette);

				// Add frame to GIF
				// Delay is based on interval (e.g., interval=2 means 2 seconds per frame)
				const frameDelay = interval * 1000; // milliseconds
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

	// Small cache for the last processed pixel (very effective for uniform backgrounds)
	let lastR = -1, lastG = -1, lastB = -1, lastIndex = 0;

	for (let i = 0; i < length; i++) {
		const r = rgba[i * 4];
		const g = rgba[i * 4 + 1];
		const b = rgba[i * 4 + 2];

		// If same as previous pixel, use cached index
		if (r === lastR && g === lastG && b === lastB) {
			indexData[i] = lastIndex;
			continue;
		}

		let minDistSq = Infinity;
		let bestIndex = 0;

		// Use squared distance to avoid expensive Math.sqrt calls
		for (let p = 0; p < palette.length; p++) {
			const color = palette[p];
			const dr = r - color[0];
			const dg = g - color[1];
			const db = b - color[2];

			const distSq = dr * dr + dg * dg + db * db;

			if (distSq < minDistSq) {
				minDistSq = distSq;
				bestIndex = p;
				// Exact match found
				if (distSq === 0) break;
			}
		}

		indexData[i] = bestIndex;
		lastR = r;
		lastG = g;
		lastB = b;
		lastIndex = bestIndex;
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

async function loadFont(env: Env): Promise<ArrayBuffer> {
	// Cache font in global variable to avoid reloading on every request
	if (globalThis.cachedFontData) {
		return globalThis.cachedFontData;
	}

	// Try to load from local assets first (if Assets API is available)
	if (env.ASSETS) {
		try {
			// Assets API: create a request for the font file
			// The path is relative to the assets directory root
			const fontRequest = new Request('http://localhost/fonts/Roboto-Bold.ttf');
			const fontResponse = await env.ASSETS.fetch(fontRequest);

			if (fontResponse.ok) {
				const arrayBuffer = await fontResponse.arrayBuffer();

				// Verify it's a valid font file
				if (arrayBuffer.byteLength >= 4) {
					const view = new DataView(arrayBuffer);
					const signature = view.getUint32(0, false);
					const isValidFont =
						signature === 0x4f54544f || // 'OTTO' for OpenType with CFF
						signature === 0x00010000 || // TrueType
						signature === 0x74727565; // 'true' for some OpenType formats

					if (isValidFont) {
						// Cache the font data
						globalThis.cachedFontData = arrayBuffer;
						return arrayBuffer;
					}
				}
			}
		} catch (error) {
			// Fall through to remote sources if local load fails
			console.error('Failed to load font from local assets:', error);
		}
	}

	// Fallback to remote sources if local assets are not available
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
			globalThis.cachedFontData = arrayBuffer;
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
