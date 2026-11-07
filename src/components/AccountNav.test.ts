import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Router } from 'vue-router';

import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import AccountNav from '@/components/AccountNav.vue';
import { routerAt } from '@/router/testing';
import { createSessionPlugin } from '@/session/plugin';
import type { Session } from '@/session/session';
import { testSession } from '@/session/testing';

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
	const { session } = await testSession(signedIn);
	const router = await routerAt(path, session);
	const { wrapper } = await mountWithApi({ '/users/me': [profile] }, () =>
		mount(AccountNav, { attachTo: document.body, global: { plugins: [router, createSessionPlugin(session)] } }),
	);
	return { wrapper, router, session };
};

describe('account controls, signed out', () => {
	it('offer to sign in, and to come back to the page after', async () => {
		const { wrapper } = await mountNav('/search?q=rye', false);
		expect(wrapper.get('a').attributes('href')).toBe('/sign-in?next=/search?q=rye');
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

	it('offer to create a channel', async () => {
		const { wrapper } = await mountNav('/', true);
		expect(wrapper.get('.panel a').attributes('href')).toBe('/channel/new');
	});

	it('show an initial for someone without an avatar', async () => {
		const { wrapper } = await mountNav('/', true, [HTTP_OK, { ...PROFILE, avatarUrl: undefined }]);
		expect(wrapper.get('.initial').text()).toBe('A');
	});

	it('still offer to sign out when the profile could not be loaded', async () => {
		const { wrapper } = await mountNav('/', true, UNAVAILABLE);

		expect(wrapper.get('.name').text()).toBe('Your account');
		expect(wrapper.find('button').exists()).toBe(true);
	});
});

describe('account controls, signing out', () => {
	it('sign out, and offer to sign in again', async () => {
		const { wrapper, session } = await mountNav('/', true);
		await wrapper.get('button').trigger('click');
		await flushPromises();

		expect(session.signedIn.value).toBe(false);
		expect(wrapper.get('a').text()).toBe('Sign in');
	});

	it('leave a page that needs an account, for signing in again to come back to it', async () => {
		const { wrapper, router } = await mountNav('/private', true);
		await wrapper.get('button').trigger('click');
		await flushPromises();

		expect(router.currentRoute.value.fullPath).toBe('/sign-in?next=/private');
	});
});

/** The account menu, opened. */
const openMenu = async (wrapper: VueWrapper): Promise<HTMLDetailsElement> => {
	const menu = wrapper.get<HTMLDetailsElement>('details').element;
	menu.open = true;
	await flushPromises();
	return menu;
};

describe('account menu', () => {
	it('closes once a link has been followed, rather than staying open over the next page', async () => {
		const { wrapper, router } = await mountNav('/', true);
		const menu = await openMenu(wrapper);
		await router.push('/search?q=rye');
		await flushPromises();

		expect(menu.open).toBe(false);
	});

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
