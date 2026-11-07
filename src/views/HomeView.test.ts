import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem } from '@/api/testing/fixtures';
import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { stubApi } from '@/api/testing/stub-api';
import { type Answer, paramsOf, type Routes } from '@/api/testing/stub-fetch';
import { memoryRouter } from '@/router/testing';
import { visitSignedOut } from '@/session/testing';
import HomeView from '@/views/HomeView.vue';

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

		// Both at once: every category's trending doesn't wait for the list of categories.
		expect(
			sentRequests()
				.map((request) => new URL(request.url).pathname)
				.toSorted(),
		).toStrictEqual(['/categories', '/feed/trending']);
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

const MUSIC = '7e6d5c4b-3a29-4180-8f7e-6d5c4b3a2918';
const CATEGORIES: Answer = [
	HTTP_OK,
	{
		items: [
			{ id: MUSIC, name: 'Music', slug: 'music' },
			{ id: '8f7e6d5c-4b3a-4291-8a0f-7e6d5c4b3a29', name: 'Sport', slug: 'sport' },
		],
	},
];

/** The whole app at `path`, with the categories answered by `categories` in turn and trending by empty pages. */
const visitHome = async (
	path: string,
	...categories: readonly Answer[]
): Promise<{ wrapper: VueWrapper; trending: () => readonly string[] }> => {
	const routes: Routes = {
		'/categories': categories.length === 0 ? [CATEGORIES] : categories,
		'/feed/trending': [
			[HTTP_OK, { items: [] }],
			[HTTP_OK, { items: [] }],
		],
	};
	const { wrapper, sentRequests } = await visitSignedOut(path, routes);
	return { wrapper, trending: () => paramsOf(sentRequests(), ['categoryId'], '/feed/trending') };
};

describe('home page categories', () => {
	it('are offered as choices after All, which is current', async () => {
		const { wrapper, trending } = await visitHome('/');

		expect(
			wrapper.findAll('.choice').map((choice) => `${choice.text()} ${String(choice.attributes('href'))}`),
		).toStrictEqual(['All /', 'Music /?category=music', 'Sport /?category=sport']);
		expect(wrapper.get('.choice[aria-current="page"]').text()).toBe('All');
		expect(trending()).toStrictEqual(['']);
	});

	it('narrow trending to the one in the address, whatever its case or spaces', async () => {
		const { wrapper, trending } = await visitHome('/?category=%20Music%20');

		expect(trending()).toStrictEqual([MUSIC]);
		expect(wrapper.get('.choice[aria-current="page"]').text()).toBe('Music');
	});

	it('name the one shown in the heading, the document title and the empty state', async () => {
		const { wrapper } = await visitHome('/?category=music');

		expect(wrapper.get('h1').text()).toBe('Trending in Music');
		expect(document.title).toBe('Trending in Music · Streamy');
		expect(wrapper.get('.home > p').text()).toBe('Nothing in Music is trending yet.');
	});
});

describe('home page categories, when the address names one the page cannot find', () => {
	it('say there is none by that name, show all of trending, and mark no choice current', async () => {
		const { wrapper, trending } = await visitHome('/?category=knitting');

		expect(trending()).toStrictEqual(['']);
		expect(wrapper.get('.notice').text()).toBe("There's no category called “knitting”. Showing all of trending.");
		expect(wrapper.find('.choice[aria-current="page"]').exists()).toBe(false);
	});

	it('say the list could not be loaded, rather than pass all of trending off as the one asked for', async () => {
		const { wrapper, trending } = await visitHome('/?category=music', UNAVAILABLE);

		expect(trending()).toStrictEqual(['']);
		expect(wrapper.get('.notice p').text()).toBe("Categories couldn't be loaded, so this is all of trending.");
		expect(wrapper.find('.choices').exists()).toBe(false);
	});

	it('ask for the list again on "Try again", narrowing trending and offering the choices once it arrives', async () => {
		const { wrapper, trending } = await visitHome('/?category=music', UNAVAILABLE, CATEGORIES);
		await wrapper.get('.notice button').trigger('click');
		await flushPromises();

		expect(trending()).toStrictEqual(['', MUSIC]);
		expect(wrapper.get('.choice[aria-current="page"]').text()).toBe('Music');
	});
});
