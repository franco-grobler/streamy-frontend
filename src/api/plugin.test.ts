import { describe, expect, it } from 'vitest';
import { createApp, inject } from 'vue';

import { API_KEY, createApiPlugin } from '@/api/plugin';
import { createStreamyApi } from '@/api/streamy';

describe(createApiPlugin, () => {
	it('provides the API to the app it is installed in', () => {
		const api = createStreamyApi({ baseUrl: 'https://api.streamy.test' });
		const app = createApp({}).use(createApiPlugin(api));

		expect(app.runWithContext(() => inject(API_KEY))).toBe(api);
	});
});
