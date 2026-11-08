import { describe, expect, it } from 'vitest';

import { checkChannel, checkChannelDetails, checkRegistrable, couldBeCredentials } from '@/api/credentials';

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

const ACCOUNT = { displayName: 'Ada Swims', username: 'ada', password: 'correct horse battery' } as const;
const ACCOUNT_NEEDS = { displayName: 'Enter a name.', username: 'Enter a username.', password: 'Too short.' } as const;
const CHANNEL = { handle: '@coldwaterclub', title: 'Cold Water Club' } as const;
const CHANNEL_NEEDS = { handle: 'Not a handle.', title: 'Enter a channel name.' } as const;

describe('the checks of a request body before it is sent', () => {
	it.each([
		[
			'an account',
			(): void => {
				checkRegistrable(ACCOUNT, ACCOUNT_NEEDS);
			},
		],
		[
			'a channel',
			(): void => {
				checkChannel(CHANNEL, CHANNEL_NEEDS);
			},
		],
	])('let %s the API would take through', (_case, check) => {
		expect(check).not.toThrow();
	});

	it('say what each field of an account the API would refuse needs', () => {
		expect(() => {
			checkRegistrable({ ...ACCOUNT, displayName: '', password: 'short' }, ACCOUNT_NEEDS);
		}).toThrow(
			expect.objectContaining({
				name: 'RefusedFieldsError',
				fields: { displayName: ['Enter a name.'], password: ['Too short.'] },
			}),
		);
	});

	it('say what each field of a channel the API would refuse needs', () => {
		expect(() => {
			checkChannel({ ...CHANNEL, title: '' }, CHANNEL_NEEDS);
		}).toThrow(expect.objectContaining({ name: 'RefusedFieldsError', fields: { title: ['Enter a channel name.'] } }));
	});
});

const LINK = { title: 'Shop', url: 'https://shop.test/' } as const;
const DETAILS = { title: 'Cold Water Club', description: '', keywords: ['sea'], links: [LINK] } as const;
/** More links than the API takes. */
const TOO_MANY_LINKS: readonly (typeof LINK)[] = Array.from({ length: 11 }, () => LINK);
const DETAILS_NEEDS = {
	title: 'Enter a name.',
	description: 'Too long.',
	keywords: 'Too many.',
	linkTitle: 'Name it.',
	linkUrl: 'Not an address.',
} as const;

describe(checkChannelDetails, () => {
	it("says what a link needs against that link's field, named as the API names it", () => {
		const links = [LINK, { title: '', url: 'club' }] as const;

		expect(() => {
			checkChannelDetails({ ...DETAILS, links }, DETAILS_NEEDS);
		}).toThrow(
			expect.objectContaining({ fields: { 'links.1.title': ['Name it.'], 'links.1.url': ['Not an address.'] } }),
		);
	});

	it.each([
		['details the API would take', DETAILS],
		// More links than the API takes are named by no field: the API is left to say so.
		['a problem no field shows', { ...DETAILS, links: TOO_MANY_LINKS }],
	] as const)('lets %s through', (_case, details) => {
		expect(() => {
			checkChannelDetails(details, DETAILS_NEEDS);
		}).not.toThrow();
	});
});
