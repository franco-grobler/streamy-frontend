import { describe, expect, it } from 'vitest';

import { type ConfigEnv, readConfig } from '@/config';

describe(readConfig, () => {
	it.each([
		['an absolute URL', 'https://api.streamy.example', 'https://api.streamy.example'],
		['a path on this origin', '/api', '/api'],
		['a URL with a trailing slash, without it', 'https://api.streamy.example/', 'https://api.streamy.example'],
	])('accepts %s', (_case, value, apiBaseUrl) => {
		expect(readConfig({ VITE_API_BASE_URL: value })).toStrictEqual({ apiBaseUrl });
	});

	it.each<[string, ConfigEnv]>([
		['missing', {}],
		['neither a URL nor a path', { VITE_API_BASE_URL: 'api.streamy.example' }],
	])('refuses a base URL that is %s', (_case, env) => {
		expect(() => readConfig(env)).toThrow('VITE_API_BASE_URL must be set');
	});
});
