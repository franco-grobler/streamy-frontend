import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { NO_CHANNEL, ownChannel, ownProfile } from '@/api/testing/fixtures';
import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Routes } from '@/api/testing/stub-fetch';
import AccountNav from '@/components/AccountNav.vue';
import { type MountedWithSession, mountWithSession } from '@/session/testing';

const PROFILE = ownProfile({ avatarUrl: 'https://cdn.streamy.test/avatars/ada.webp' });

/**
 * The account controls at `path`, for someone signed in or not, with the profile and their channel answered, unless
 * `routes` answers otherwise. Attached to the document, so focus can move; vitest.setup.ts unmounts it after the test.
 */
const mountNav = async (path: string, signedIn: boolean, routes: Routes = {}): Promise<MountedWithSession> =>
	mountWithSession({ '/users/me': [[HTTP_OK, PROFILE]], ...ownChannel(), ...routes }, { path, signedIn }, () =>
		mount(AccountNav, { attachTo: document.body }),
	);

/** Where the menu's links lead: each one's text and address. */
const linksOf = (wrapper: VueWrapper): readonly (readonly [string, string | undefined])[] =>
	wrapper.findAll('.panel a').map((link) => [link.text(), link.attributes('href')]);

/** The account menu, opened as a click on its summary would: the element opens, and says so with a toggle event. */
const openMenu = async (wrapper: VueWrapper): Promise<HTMLDetailsElement> => {
	const menu = wrapper.get<HTMLDetailsElement>('details');
	menu.element.open = true;
	await menu.trigger('toggle');
	return menu.element;
};

describe('account controls, signed out', () => {
	it('offer to sign in, and to come back to the page after', async () => {
		const { wrapper } = await mountNav('/search?q=rye', false);
		expect(wrapper.get('a').attributes('href')).toBe('/sign-in?next=/search?q=rye');
	});

	it('show no notification bell', async () => {
		const { wrapper } = await mountNav('/', false);
		expect(wrapper.find('button[aria-controls="notifications-inbox"]').exists()).toBe(false);
	});

	it('offer to sign in without a page to come back to, from the sign-in page itself', async () => {
		const { wrapper } = await mountNav('/sign-in', false);
		expect(wrapper.get('a').attributes('href')).toBe('/sign-in');
	});
});

describe('account controls, signed in', () => {
	it('show who is signed in, by their avatar and name', async () => {
		const { wrapper } = await mountNav('/', true);

		expect(wrapper.get('summary').attributes('aria-label')).toBe('Account: Ada Swims');
		expect(wrapper.get('img').attributes('src')).toBe(PROFILE.avatarUrl);
		expect(wrapper.get('.name').text()).toBe('Ada Swims');
	});

	it('lead to the library, the studio, their channel and the settings', async () => {
		const { wrapper } = await mountNav('/', true);
		expect(linksOf(wrapper)).toStrictEqual([
			['Subscriptions', '/subscriptions'],
			['History', '/history'],
			['Liked videos', '/liked'],
			['Watch later', '/watch-later'],
			['Your playlists', '/playlists'],
			['Studio', '/studio'],
			['Your channel', '/@coldwaterclub'],
			['Account settings', '/settings/account'],
			['Notification settings', '/settings/notifications'],
		]);
	});

	it('close once one of their links has been followed', async () => {
		const { wrapper, router } = await mountNav('/', true);
		const menu = await openMenu(wrapper);
		await router.push('/subscriptions');
		await flushPromises();

		expect(menu.open).toBe(false);
	});

	it('show an initial for someone without an avatar', async () => {
		const { wrapper } = await mountNav('/', true, { '/users/me': [[HTTP_OK, { ...PROFILE, avatarUrl: undefined }]] });
		expect(wrapper.get('.initial').text()).toBe('A');
	});

	it('come with the notification bell', async () => {
		const { wrapper } = await mountNav('/', true);
		expect(wrapper.find('button[aria-controls="notifications-inbox"]').exists()).toBe(true);
	});
});

describe("account menu, the viewer's channel", () => {
	it.each([
		[
			'offers to create one, in its place, to someone who has none',
			NO_CHANNEL,
			[['Create your channel', '/channel/new']],
		],
		["offers neither theirs nor a new one while the API can't say whether they have one", UNAVAILABLE, []],
	] as const)('%s', async (_case, own, offered) => {
		const { wrapper } = await mountNav('/', true, ownChannel(own));
		expect(linksOf(wrapper).filter(([text]) => text.endsWith('channel'))).toStrictEqual(offered);
	});
});

describe('account controls, signing out', () => {
	it('still offer to sign out when the profile could not be loaded', async () => {
		const { wrapper } = await mountNav('/', true, { '/users/me': [UNAVAILABLE] });

		expect(wrapper.get('.name').text()).toBe('Your account');
		expect(wrapper.find('.account-menu button').exists()).toBe(true);
	});

	it('sign out, and offer to sign in again', async () => {
		const { wrapper, session } = await mountNav('/', true);
		await wrapper.get('.account-menu button').trigger('click');
		await flushPromises();

		expect(session.signedIn.value).toBe(false);
		expect(wrapper.get('a').text()).toBe('Sign in');
	});

	it('leave a page that needs an account, for signing in again to come back to it', async () => {
		const { wrapper, router } = await mountNav('/private', true);
		await wrapper.get('.account-menu button').trigger('click');
		await flushPromises();

		expect(router.currentRoute.value.fullPath).toBe('/sign-in?next=/private');
	});
});

describe('account menu', () => {
	it('closes on Escape, handing focus back to its opener', async () => {
		const { wrapper } = await mountNav('/', true);
		const menu = await openMenu(wrapper);
		await wrapper.get('details').trigger('keydown', { key: 'Escape' });

		expect(menu.open).toBe(false);
		expect(document.activeElement).toBe(wrapper.get('summary').element);
	});

	it('leaves Escape alone while it is closed', async () => {
		const { wrapper } = await mountNav('/', true);
		const opener = wrapper.get('summary').element;
		await wrapper.get('details').trigger('keydown', { key: 'Escape' });

		expect(document.activeElement).not.toBe(opener);
	});
});

/** Opens the notifications inbox from its bell. */
const openInbox = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('button.opener').trigger('click');
	await flushPromises();
};

describe('header popups', () => {
	it('open one at a time: the inbox closes the account menu, and the menu the inbox', async () => {
		const { wrapper } = await mountNav('/', true);
		const menu = await openMenu(wrapper);
		await openInbox(wrapper);
		expect([menu.open, wrapper.find('#notifications-inbox').exists()]).toStrictEqual([false, true]);

		await openMenu(wrapper);
		expect([menu.open, wrapper.find('#notifications-inbox').exists()]).toStrictEqual([true, false]);
	});

	it('close on a click outside them, and stay open for a click inside', async () => {
		const { wrapper } = await mountNav('/', true);
		await openInbox(wrapper);
		await wrapper.get('#notifications-inbox h2').trigger('click');
		expect(wrapper.find('#notifications-inbox').exists()).toBe(true);

		document.body.click();
		await flushPromises();
		expect(wrapper.find('#notifications-inbox').exists()).toBe(false);
	});

	it('leave the account menu closed when a page change closes the inbox', async () => {
		const { wrapper, router } = await mountNav('/', true);
		await openInbox(wrapper);
		await router.push('/search?q=rye');
		await flushPromises();
		expect([
			wrapper.get<HTMLDetailsElement>('details').element.open,
			wrapper.find('#notifications-inbox').exists(),
		]).toStrictEqual([false, false]);
	});
});
