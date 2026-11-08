import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Router } from 'vue-router';

import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import AccountNav from '@/components/AccountNav.vue';
import type { Session } from '@/session/session';
import { sessionAt } from '@/session/testing';

const PROFILE = {
	id: '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b',
	createdAt: '2026-10-01T09:00:00Z',
	updatedAt: '2026-10-01T09:00:00Z',
	displayName: 'Ada Swims',
	avatarUrl: 'https://cdn.streamy.test/avatars/ada.webp',
};

interface Mounted {
	readonly wrapper: VueWrapper;
	readonly router: Router;
	readonly session: Session;
}

/**
 * The account controls at `path`, for someone signed in or not, with the profile answered by `profile`. Attached to the
 * document, so focus can move; vitest.setup.ts unmounts it after the test.
 */
const mountNav = async (
	path: string,
	signedIn: boolean,
	profile: readonly [status: number, body?: unknown] = [HTTP_OK, PROFILE],
): Promise<Mounted> => {
	const { session, router, plugins } = await sessionAt(path, signedIn);
	const { wrapper } = await mountWithApi({ '/users/me': [profile] }, () =>
		mount(AccountNav, { attachTo: document.body, global: { plugins: [...plugins] } }),
	);
	return { wrapper, router, session };
};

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

	it('lead to the library and the settings, and offer to create a channel', async () => {
		const { wrapper } = await mountNav('/', true);
		expect(wrapper.findAll('.panel a').map((link) => [link.text(), link.attributes('href')])).toStrictEqual([
			['Subscriptions', '/subscriptions'],
			['History', '/history'],
			['Liked videos', '/liked'],
			['Watch later', '/watch-later'],
			['Your playlists', '/playlists'],
			['Create your channel', '/channel/new'],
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
		const { wrapper } = await mountNav('/', true, [HTTP_OK, { ...PROFILE, avatarUrl: undefined }]);
		expect(wrapper.get('.initial').text()).toBe('A');
	});

	it('come with the notification bell', async () => {
		const { wrapper } = await mountNav('/', true);
		expect(wrapper.find('button[aria-controls="notifications-inbox"]').exists()).toBe(true);
	});

	it('still offer to sign out when the profile could not be loaded', async () => {
		const { wrapper } = await mountNav('/', true, UNAVAILABLE);

		expect(wrapper.get('.name').text()).toBe('Your account');
		expect(wrapper.find('.account-menu button').exists()).toBe(true);
	});
});

describe('account controls, signing out', () => {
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
