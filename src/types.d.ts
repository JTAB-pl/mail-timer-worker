declare module '@resvg/resvg-wasm/index_bg.wasm' {
	const wasm: ArrayBuffer;
	export default wasm;
}

declare module 'gifenc' {
	export class GIFEncoder {
		constructor(options?: { repeat?: number });
		writeFrame(
			indexData: Uint8Array,
			width: number,
			height: number,
			options: {
				palette: number[] | number[][];
				delay: number;
				transparent: boolean;
				transparentColorIndex?: number;
			}
		): void;
		finish(): void;
		bytes(): Uint8Array;
	}
}

// Polyfill type for process in Cloudflare Workers
declare namespace NodeJS {
	interface ProcessEnv {
		[key: string]: string | undefined;
	}
}

declare const process: {
	env: NodeJS.ProcessEnv;
	version: string;
	versions: Record<string, string>;
	platform: string;
	nextTick: (fn: () => void) => void;
};
