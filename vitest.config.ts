import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config.ts';

export default mergeConfig(
	viteConfig,
	defineConfig({
		test: {
			environment: 'happy-dom',
			include: ['src/**/*.test.ts'],
			setupFiles: ['vitest.setup.ts'],
			restoreMocks: true,
			unstubGlobals: true,
			testTimeout: 5000,
			coverage: {
				provider: 'v8',
				include: ['src/**/*.{ts,vue}'],
				exclude: ['src/**/*.test.ts', 'src/**/*.d.ts', 'src/main.ts', 'src/api/generated/**', 'src/api/domains/**'],
				reporter: ['text', 'html', 'lcov'],
				thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
			},
		},
	}),
);
