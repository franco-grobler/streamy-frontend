import { fileURLToPath } from 'node:url';

import vue from '@vitejs/plugin-vue';
import browserslist from 'browserslist';
import { browserslistToTargets } from 'lightningcss';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [vue()],
	resolve: {
		alias: { '@': fileURLToPath(new URL('src', import.meta.url)) },
	},
	/*
	 * Vanilla CSS, post-processed by Lightning CSS for the browsers in package.json "browserslist":
	 * vendor prefixes and syntax lowering, so styles behave the same across engines.
	 */
	css: {
		transformer: 'lightningcss',
		lightningcss: { targets: browserslistToTargets(browserslist()) },
	},
	build: {
		cssMinify: 'lightningcss',
		target: 'baseline-widely-available',
	},
});
