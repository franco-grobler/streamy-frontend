import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Plugin } from 'vue';

import { HTTP_OK } from '@/api/testing/http';
import { stubApi } from '@/api/testing/stub-api';
import App from '@/App.vue';
import { memoryRouter, type Routed, routerAt } from '@/router/testing';
import { signedOutPlugin } from '@/session/testing';

/** The home page loads the trending feed; an empty one is all these tests need. */
const emptyFeed = (): Plugin => stubApi({ '/feed/trending': [[HTTP_OK, { items: [] }]] }).plugin;

const mountAt = async (path: string): Promise<Routed> => {
	const router = await routerAt(path);
	// Attached to the document, so focus can move; vitest.setup.ts unmounts it after the test.
	const wrapper = mount(App, {
		global: { plugins: [router, emptyFeed(), await signedOutPlugin()] },
		attachTo: document.body,
	});
	await flushPromises();
	return { wrapper, router };
};

describe('app shell', () => {
	it('renders the home page at the root', async () => {
		const { wrapper } = await mountAt('/');
		expect(wrapper.get('main h1').text()).toBe('Trending');
	});

	it('renders the not-found page, linking home, for an unknown path', async () => {
		const { wrapper } = await mountAt('/missing');
		expect(wrapper.get('main h1').text()).toBe("This page isn't available");
		expect(wrapper.get('main a').attributes('href')).toBe('/');
	});

	it('links the wordmark home', async () => {
		const { wrapper } = await mountAt('/missing');
		expect(wrapper.get('header a').attributes()).toMatchObject({ href: '/', 'aria-label': 'Streamy home' });
	});

	it('offers a skip link to the main content', async () => {
		const { wrapper } = await mountAt('/');
		expect(wrapper.get('a.skip-link').attributes('href')).toBe('#main');
		expect(wrapper.get('#main').element.tagName).toBe('MAIN');
	});
});

describe('focus after navigation', () => {
	it('leaves focus alone on the first page load', async () => {
		// As in main.ts: the router makes its initial navigation after the app has mounted.
		const router = memoryRouter();
		mount(App, { global: { plugins: [router, emptyFeed(), await signedOutPlugin()] }, attachTo: document.body });
		await router.isReady();
		await flushPromises();
		expect(router.currentRoute.value.path).toBe('/');
		expect(document.activeElement).toBe(document.body);
	});

	it('moves focus to the new page after navigating', async () => {
		const { wrapper, router } = await mountAt('/');
		await router.push('/missing');
		await flushPromises();
		expect(document.activeElement).toBe(wrapper.get('main').element);
	});

	it('leaves focus on the control that made a navigation that keeps the page', async () => {
		const { wrapper, router } = await mountAt('/');
		const skip = wrapper.get<HTMLElement>('.skip-link').element;
		skip.focus();
		await router.push('/?category=music');
		await flushPromises();
		expect(document.activeElement).toBe(skip);
	});

	it('does nothing if the app unmounts while a navigation is settling', async () => {
		const { wrapper, router } = await mountAt('/');
		// Runs right after the app's own afterEach, which is still waiting for the new page to render.
		router.afterEach(() => {
			wrapper.unmount();
		});
		await router.push('/missing');
		await flushPromises();
		expect(document.activeElement).toBe(document.body);
	});
});
