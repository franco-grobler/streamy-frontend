import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
	input: './openapi/streamy.yaml',
	// Formatted with the repository's own oxfmt settings, so a regeneration diff is the API's change and nothing else.
	output: { path: './src/api/generated', clean: true, postProcess: ['oxfmt'] },
	plugins: [
		'@hey-api/client-fetch',
		'@hey-api/typescript',
		// Zod schemas for every request and response the spec describes.
		'zod',
		// Each operation validates what it sends and what it receives against those schemas.
		{ name: '@hey-api/sdk', validator: { request: true, response: true } },
	],
});
