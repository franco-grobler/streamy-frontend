import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem } from '@/api/testing/fixtures';
import { stubApi } from '@/api/testing/stub-api';
import type { Answer } from '@/api/testing/stub-fetch';
import { memoryRouter } from '@/router/testing';
import HomeView from '@/views/HomeView.vue';

const HTTP_OK = 200;
const HTTP_UNAVAILABLE = 503;
const UNAVAILABLE: Answer = [HTTP_UNAVAILABLE, { message: 'Try again later.' }];

/** The home page, with the trending feed answering `answers` in turn. */
const mountHome = (...answers: readonly Answer[]): { wrapper: VueWrapper; sentRequests: () => readonly Request[] } => {
	const { plugin, sentRequests } = stubApi({ '/feed/trending': answers });
	const router = memoryRouter();
	return { wrapper: mount(HomeView, { global: { plugins: [router, plugin] } }), sentRequests };
};

describe('home page', () => {
	it('says it is loading until the trending feed arrives', () => {
		const { wrapper } = mountHome([HTTP_OK, { items: [] }]);
		expect(wrapper.get('[role="status"]').text()).toBe('Loading trending videos…');
	});

	it('shows a card per trending video', async () => {
		const items = [feedItem(), feedItem({ videoId: '9d8e7f60-5a4b-4c3d-9e2f-1a0b9c8d7e6f', title: 'Second' })];
		const { wrapper, sentRequests } = mountHome([HTTP_OK, { items }]);
		await flushPromises();

		expect(sentRequests().map((request) => new URL(request.url).pathname)).toStrictEqual(['/feed/trending']);
		expect(wrapper.findAll('li h2').map((title) => title.text())).toStrictEqual([
			'Night swim in the Atlantic',
			'Second',
		]);
	});

	it('says so when nothing is trending', async () => {
		const { wrapper } = mountHome([HTTP_OK, { items: [] }]);
		await flushPromises();
		expect(wrapper.get('p').text()).toBe('Nothing is trending yet. Check back soon.');
	});

	it('reports a failure, and loads again on "Try again"', async () => {
		const { wrapper } = mountHome(UNAVAILABLE, [HTTP_OK, { items: [feedItem()] }]);
		await flushPromises();
		expect(wrapper.get('[role="alert"]').text()).toContain('Trending videos could not be loaded.');

		await wrapper.get('button').trigger('click');
		await flushPromises();
		expect(wrapper.findAll('li')).toHaveLength(1);
	});
});
