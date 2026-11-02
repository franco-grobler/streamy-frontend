import { fileURLToPath } from 'node:url';

import vue from '@vitejs/plugin-vue';
import browserslist from 'browserslist';
import { browserslistToTargets } from 'lightningcss';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [vue()],
	server: {
		/*
		 * The backend's docker-compose port. The app calls /api (.env.development) and the dev server forwards it, so
		 * the browser never makes a cross-origin request.
		 */
		proxy: {
			'/api': { target: 'http://localhost:8080', changeOrigin: true, rewrite: (path) => path.replace(/^\/api/u, '') },
		},
	},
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
