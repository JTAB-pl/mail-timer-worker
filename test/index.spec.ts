import { env as baseEnv, createExecutionContext, waitOnExecutionContext, SELF } from 'cloudflare:test';
import { describe, it, expect, vi, beforeAll } from 'vitest';

// Create test environment without SECRET_KEY to avoid signature validation
const env = { ...baseEnv, SECRET_KEY: undefined } as Env;

// Mock satori and related modules to avoid CommonJS issues
vi.mock('satori', () => ({
	default: vi.fn(() => Promise.resolve('<svg></svg>')),
}));

vi.mock('@resvg/resvg-wasm', () => ({
	initWasm: vi.fn(() => Promise.resolve()),
	Resvg: vi.fn(() => ({
		render: vi.fn(() => ({
			pixels: new Uint8Array(500 * 120 * 4),
		})),
	})),
}));

vi.mock('gifenc', () => ({
	GIFEncoder: vi.fn(() => ({
		writeFrame: vi.fn(),
		finish: vi.fn(),
		bytes: vi.fn(() => new Uint8Array([0x47, 0x49, 0x46])), // GIF header
	})),
}));

import worker from '../src/index';

// For now, you'll need to do something like this to get a correctly-typed
// `Request` to pass to `worker.fetch()`.
const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

describe('Mail Timer Worker', () => {
	it('returns 404 for non-/timer paths', async () => {
		const request = new IncomingRequest('http://example.com/');
		const ctx = createExecutionContext();
		const response = await worker.fetch!(request, env, ctx);
		await waitOnExecutionContext(ctx);
		expect(response.status).toBe(404);
		expect(await response.text()).toBe('Not Found');
	});

	it('returns 400 when end parameter is missing', async () => {
		const request = new IncomingRequest('http://example.com/timer');
		const ctx = createExecutionContext();
		const response = await worker.fetch!(request, env, ctx);
		await waitOnExecutionContext(ctx);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('Missing "end" param');
	});

	it('returns 400 when end parameter has invalid date format', async () => {
		const request = new IncomingRequest('http://example.com/timer?end=invalid-date');
		const ctx = createExecutionContext();
		const response = await worker.fetch!(request, env, ctx);
		await waitOnExecutionContext(ctx);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('Invalid date format');
	});

	it('returns 400 when bg parameter has invalid hex format', async () => {
		const futureDate = new Date(Date.now() + 60000).toISOString();
		const request = new IncomingRequest(`http://example.com/timer?end=${futureDate}&bg=invalid`);
		const ctx = createExecutionContext();
		const response = await worker.fetch!(request, env, ctx);
		await waitOnExecutionContext(ctx);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('Invalid bg color format');
	});

	it('responds with 404 for non-/timer paths (integration style)', async () => {
		const response = await SELF.fetch('https://example.com/');
		expect(response.status).toBe(404);
	});

	it('responds with 403 for /timer without signature when SECRET_KEY is set (integration style)', async () => {
		const response = await SELF.fetch('https://example.com/timer');
		expect(response.status).toBe(403);
	});
});
