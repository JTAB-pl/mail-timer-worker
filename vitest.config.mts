import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig({
	test: {
		poolOptions: {
			workers: {
				wrangler: { configPath: './wrangler.jsonc' },
				miniflare: {
					compatibilityDate: '2025-09-06',
				},
			},
		},
	},
	ssr: {
		noExternal: [
			// Force bundling of dependencies that have CommonJS issues in Workers environment
			'satori',
			'css-color-keywords',
			'css-to-react-native',
		],
	},
});
