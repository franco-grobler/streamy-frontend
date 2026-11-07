import { describe, expect, it } from 'vitest';

import { checkRegistrable, couldBeCredentials } from '@/api/credentials';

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

describe(checkRegistrable, () => {
	const ACCOUNT = { displayName: 'Ada Swims', username: 'ada', password: 'correct horse battery' } as const;

	it('lets an account the API would register through', () => {
		expect(() => {
			checkRegistrable(ACCOUNT);
		}).not.toThrow();
	});

	it('names each field the API would refuse', () => {
		expect(() => {
			checkRegistrable({ ...ACCOUNT, displayName: '', password: 'short' });
		}).toThrow(expect.objectContaining({ name: 'RefusedAccountError', fields: ['displayName', 'password'] }));
	});
});
