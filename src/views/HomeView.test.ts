import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem } from '@/api/testing/fixtures';
import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type Answer, paramsOf, type Routes } from '@/api/testing/stub-fetch';
import { tryAgain } from '@/components/testing';
import { mountWithSession, visitAs } from '@/session/testing';
import HomeView from '@/views/HomeView.vue';

const SECOND = feedItem({ videoId: '9d8e7f60-5a4b-4c3d-9e2f-1a0b9c8d7e6f', title: 'Second' });
const FEED: Answer = [HTTP_OK, { items: [feedItem(), SECOND] }];
const EMPTY: Answer = [HTTP_OK, { items: [] }];

interface Viewer {
	readonly signedIn?: boolean;
	readonly feed?: 'for-you' | 'trending';
}

/** The home page for a viewer signed in or not, with the feeds answering from `routes`, once its requests settle. */
const mountHome = async (routes: Routes, { signedIn = false, feed }: Viewer = {}): Promise<VueWrapper> => {
	const { wrapper } = await mountWithSession(routes, { path: '/', signedIn }, () =>
		mount(HomeView, { props: feed === undefined ? {} : { feed } }),
	);
	return wrapper;
};

/** The home page for someone signed in, with their own feed answered by `answer`. */
const mountOwnFeed = async (answer: Answer): Promise<VueWrapper> =>
	mountHome({ '/feed/home': [answer] }, { signedIn: true });
const titlesOf = (wrapper: VueWrapper): readonly string[] => wrapper.findAll('li h2').map((title) => title.text());

describe('home page, signed out', () => {
	it('shows a card per trending video, under no choice of feed', async () => {
		const wrapper = await mountHome({ '/feed/trending': [FEED] });

		expect(wrapper.get('h1').text()).toBe('Trending');
		expect(titlesOf(wrapper)).toStrictEqual(['Night swim in the Atlantic', 'Second']);
		expect(wrapper.find('nav').exists()).toBe(false);
	});

	it('shows what is popular when nothing is trending', async () => {
		const wrapper = await mountHome({ '/feed/trending': [EMPTY], '/feed/home': [FEED] });

		expect(wrapper.get('h1 + p').text()).toBe("Nothing is trending yet, so here's what's popular.");
		expect(titlesOf(wrapper)).toStrictEqual(['Night swim in the Atlantic', 'Second']);
	});

	it('says so when nothing is trending or popular', async () => {
		const wrapper = await mountHome({ '/feed/trending': [EMPTY], '/feed/home': [EMPTY] });
		expect(wrapper.text()).toContain('Nothing has been published yet. Check back soon.');
	});

	it('reports a failure, and loads again on "Try again"', async () => {
		const wrapper = await mountHome({ '/feed/trending': [UNAVAILABLE, FEED] });
		expect(wrapper.get('[role="alert"]').text()).toContain('Trending videos could not be loaded.');

		await tryAgain(wrapper);
		expect(titlesOf(wrapper)).toHaveLength(2);
	});
});

describe('home page, signed in', () => {
	it("shows the viewer's own feed, marked as the current one", async () => {
		const wrapper = await mountOwnFeed(FEED);

		expect(wrapper.get('h1').text()).toBe('For you');
		expect(titlesOf(wrapper)).toStrictEqual(['Night swim in the Atlantic', 'Second']);
		expect(wrapper.get('nav [aria-current="page"]').text()).toBe('For you');
	});

	it('shows what is trending when that is the feed chosen, with a way back', async () => {
		const wrapper = await mountHome({ '/feed/trending': [FEED] }, { signedIn: true, feed: 'trending' });

		expect(wrapper.get('h1').text()).toBe('Trending');
		expect(wrapper.get('nav [aria-current="page"]').text()).toBe('Trending');
		expect(wrapper.get('nav a').attributes('href')).toBe('/');
	});

	it('says so when nothing is trending, rather than show their own feed as popular', async () => {
		const { wrapper } = await visitAs(true, '/?feed=trending', { '/feed/trending': [EMPTY] });
		expect(wrapper.get('.home > p').text()).toBe('Nothing is trending yet. Check back soon.');
	});

	it('points an empty feed at what is trending', async () => {
		const wrapper = await mountOwnFeed(EMPTY);
		expect(wrapper.get('h1 ~ p').text()).toContain('Your feed fills up as you watch and subscribe.');
		expect(wrapper.get('h1 ~ p a').attributes('href')).toBe('/?feed=trending');
	});
});

describe('home page address', () => {
	it.each([
		['/', 'For you'],
		['/?feed=trending', 'Trending'],
		['/?feed=anything-else', 'For you'],
		['/?category=music', 'Trending'],
	])('at %s shows %s', async (path, heading) => {
		const { wrapper } = await visitAs(true, path, { '/feed/home': [EMPTY], '/feed/trending': [EMPTY] });
		expect(wrapper.get('h1').text()).toBe(heading);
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

/** A category among the choices; the feeds are choices too, for someone signed in. */
const CHOICE = 'nav[aria-label="Categories"] .choice';

interface HomeVisit {
	/** The categories' answers, in turn. */
	readonly categories?: readonly Answer[];
	readonly signedIn?: boolean;
}

/** The whole app at `path`, with the categories answered by `categories` and trending by empty pages. */
const visitHome = async (
	path: string,
	{ categories = [CATEGORIES], signedIn = false }: HomeVisit = {},
): Promise<{ wrapper: VueWrapper; trending: () => readonly string[] }> => {
	const routes: Routes = { '/categories': categories, '/feed/trending': [EMPTY, EMPTY], '/feed/home': [EMPTY] };
	const { wrapper, sentRequests } = await visitAs(signedIn, path, routes);
	return { wrapper, trending: () => paramsOf(sentRequests(), ['categoryId'], '/feed/trending') };
};

describe('home page categories', () => {
	it('are offered as choices after All, which is current', async () => {
		const { wrapper, trending } = await visitHome('/');

		expect(
			wrapper.findAll(CHOICE).map((choice) => `${choice.text()} ${String(choice.attributes('href'))}`),
		).toStrictEqual(['All /', 'Music /?category=music', 'Sport /?category=sport']);
		expect(wrapper.get(`${CHOICE}[aria-current="page"]`).text()).toBe('All');
		// Exactly one trending request, started at once rather than after the list of categories.
		expect(trending()).toStrictEqual(['']);
	});

	it('narrow trending to the one in the address, whatever its case or spaces', async () => {
		const { wrapper, trending } = await visitHome('/?category=%20Music%20');

		expect(trending()).toStrictEqual([MUSIC]);
		expect(wrapper.get(`${CHOICE}[aria-current="page"]`).text()).toBe('Music');
	});

	it('name the one shown in the heading, the document title and the empty state', async () => {
		const { wrapper } = await visitHome('/?category=music');

		expect(wrapper.get('h1').text()).toBe('Trending in Music');
		expect(document.title).toBe('Trending in Music · Streamy');
		expect(wrapper.get('.home > p:not(.notice)').text()).toBe('Nothing in Music is trending yet.');
	});
});

describe('home page categories, when the address names one the page cannot find', () => {
	it('say there is none by that name, show all of trending, and mark no choice current', async () => {
		const { wrapper, trending } = await visitHome('/?category=knitting');

		expect(trending()).toStrictEqual(['']);
		expect(wrapper.get('.notice').text()).toBe("There's no category called “knitting”. Showing all of trending.");
		expect(wrapper.find(`${CHOICE}[aria-current="page"]`).exists()).toBe(false);
	});

	it('say the list could not be loaded, rather than pass all of trending off as the one asked for', async () => {
		const { wrapper, trending } = await visitHome('/?category=music', { categories: [UNAVAILABLE] });

		expect(trending()).toStrictEqual(['']);
		expect(wrapper.get('.notice p').text()).toBe("Categories couldn't be loaded, so this is all of trending.");
		expect(wrapper.find('nav[aria-label="Categories"]').exists()).toBe(false);
	});

	it('ask for the list again on "Try again", narrowing trending and offering the choices once it arrives', async () => {
		const { wrapper, trending } = await visitHome('/?category=music', { categories: [UNAVAILABLE, CATEGORIES] });
		await wrapper.get('.notice button').trigger('click');
		await flushPromises();

		expect(trending()).toStrictEqual(['', MUSIC]);
		expect(wrapper.get(`${CHOICE}[aria-current="page"]`).text()).toBe('Music');
	});
});

describe('home page categories, signed in', () => {
	it('narrow the Trending feed, with All going back to the whole of it', async () => {
		const { wrapper, trending } = await visitHome('/?category=music', { signedIn: true });

		expect(trending()).toStrictEqual([MUSIC]);
		expect(wrapper.get('nav[aria-label="Feeds"] [aria-current="page"]').text()).toBe('Trending');
		expect(wrapper.get(CHOICE).attributes('href')).toBe('/?feed=trending');
	});
});
