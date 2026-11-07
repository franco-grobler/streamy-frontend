import { describe, expect, it } from 'vitest';

import { couldBeCredentials } from '@/api/credentials';

describe(couldBeCredentials, () => {
	it('accepts a username and a password the API would check', () => {
		expect(couldBeCredentials('ada', 'correct horse battery')).toBe(true);
	});

	it.each([
		['a password shorter than the API allows', 'ada', 'short'],
		['no username', '', 'correct horse battery'],
	])('refuses %s', (_case, username, password) => {
		expect(couldBeCredentials(username, password)).toBe(false);
	});
});
