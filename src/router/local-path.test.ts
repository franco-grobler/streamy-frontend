import { describe, expect, it } from 'vitest';

import { localPath } from '@/router/local-path';

describe(localPath, () => {
	it.each([['/watch/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6'], ['/search?q=rye']])(
		'keeps %s, a path in the app',
		(path) => {
			expect(localPath(path)).toBe(path);
		},
	);

	it.each([
		['a missing value', undefined],
		['a repeated value', ['/a', '/b'] as const],
		['an address elsewhere', 'https://elsewhere.example/'],
		['a protocol-relative address', '//elsewhere.example/'],
		['a backslashed address', String.raw`/\elsewhere.example/`],
		['a relative path', 'watch'],
	])('drops %s', (_case, value) => {
		expect(localPath(value)).toBeUndefined();
	});
});
