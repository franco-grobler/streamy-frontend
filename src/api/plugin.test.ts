import { describe, expect, it } from 'vitest';
import { createApp } from 'vue';

import { createApiPlugin, useApi } from '@/api/plugin';
import { createStreamyApi } from '@/api/streamy';

describe(useApi, () => {
	it('returns the API the plugin provides', () => {
		const api = createStreamyApi({ baseUrl: 'https://api.streamy.test' });
		const app = createApp({}).use(createApiPlugin(api));

		expect(app.runWithContext(() => useApi())).toBe(api);
	});

	it('says what is missing when the plugin is not installed', () => {
		const app = createApp({});

		expect(() => app.runWithContext(() => useApi())).toThrow('useApi() needs the API plugin');
	});
});
