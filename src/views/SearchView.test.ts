import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { HTTP_OK } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import { type Answer, paramsOf } from '@/api/testing/stub-fetch';
import App from '@/App.vue';
import { routerAt } from '@/router/testing';
import { signedOutPlugin } from '@/session/testing';

/** A page of results: a video for each of `titles`, followed by another page when `nextCursor` is given. */
const results = (titles: readonly string[], nextCursor?: string): Answer => [
	HTTP_OK,
	{
		items: titles.map((title, index) => ({
			type: 'video',
			video: { id: `6f1c2a9e-3b4d-4c5e-8f60-71829300000${String(index)}`, title },
		})),
		nextCursor,
	},
];

interface Visited {
	readonly wrapper: VueWrapper;
	/** The search each request for results asked: its q, type and cursor. */
	readonly searches: () => readonly string[];
}

/** The app at `path`, with the search API answering `answers` in turn. */
const visit = async (path: string, ...answers: readonly Answer[]): Promise<Visited> => {
	const router = await routerAt(path);
	const session = await signedOutPlugin();
	const { wrapper, sentRequests } = await mountWithApi({ '/search': answers }, () =>
		mount(App, { global: { plugins: [router, session] } }),
	);
	return {
		wrapper,
		searches: () => paramsOf(sentRequests(), ['q', 'type', 'cursor']),
	};
};

const titlesOf = (wrapper: VueWrapper): readonly string[] => wrapper.findAll('main h2').map((title) => title.text());

describe('search page', () => {
	it('searches every kind of result for the trimmed query in the address', async () => {
		const { wrapper, searches } = await visit('/search?q=%20night%20swim%20', results(['Night swim']));

		expect(wrapper.get('main h1').text()).toBe('Results for “night swim”');
		expect(searches()).toStrictEqual(['night swim |  | ']);
		expect(titlesOf(wrapper)).toStrictEqual(['Night swim']);
	});

	it('offers more results a page at a time', async () => {
		const { wrapper, searches } = await visit('/search?q=rye', results(['Rye'], 'page-2'), results(['Rye, again']));
		await wrapper.get('button.more').trigger('click');
		await flushPromises();

		expect(searches()).toStrictEqual(['rye |  | ', 'rye |  | page-2']);
	});

	it.each([
		['', 'Nothing matches'],
		['&type=video', 'No videos match'],
		['&type=channel', 'No channels match'],
		['&type=playlist', 'No playlists match'],
	])('says when nothing matches, by kind (%s)', async (filter, nothing) => {
		const { wrapper } = await visit(`/search?q=xyzzy${filter}`, results([]));
		expect(wrapper.get('.search-view > p').text()).toBe(`${nothing} “xyzzy”. Check the spelling, or try fewer words.`);
	});

	it('offers more rather than saying nothing matches, when a page’s results were all left out', async () => {
		const skipped: Answer = [HTTP_OK, { items: [{ type: 'video' }], nextCursor: 'page-2' }];
		const { wrapper } = await visit('/search?q=rye', skipped, results(['Rye, again']));
		expect(wrapper.text()).not.toContain('Nothing matches');

		await wrapper.get('button.more').trigger('click');
		await flushPromises();
		expect(titlesOf(wrapper)).toStrictEqual(['Rye, again']);
	});

	it('titles the document after the search', async () => {
		await visit('/search?q=night%20swim', results(['Night swim']));
		expect(document.title).toBe('night swim · Search · Streamy');
	});
});

describe('search page without a search', () => {
	it.each([
		['no q', '/search'],
		['an empty q', '/search?q=%20'],
		['a repeated q', '/search?q=rye&q=sourdough'],
	])('asks for one, for %s, and searches for nothing', async (_case, path) => {
		const { wrapper, searches } = await visit(path);

		expect(wrapper.get('main h1').text()).toBe('Search');
		expect(wrapper.get('main p').text()).toBe('Search for a video with the box at the top of the page.');
		expect(searches()).toStrictEqual([]);
		expect(document.title).toBe('Search · Streamy');
	});
});

const CHANNEL_ID = '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e';
const PLAYLIST_ID = '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a';

/** A page with a channel that has a handle and an avatar, one with neither, and a playlist with and without details. */
const MIXED: Answer = [
	HTTP_OK,
	{
		items: [
			{
				type: 'channel',
				channel: {
					id: CHANNEL_ID,
					handle: '@coldwaterclub',
					title: 'Cold Water Club',
					avatarUrl: 'https://cdn.streamy.test/avatars/cold-water-club.webp',
					subscribers: 1200,
				},
			},
			{ type: 'channel', channel: { id: CHANNEL_ID.replace('0b', '1c'), title: 'No Handle Yet' } },
			{
				type: 'playlist',
				playlist: {
					id: PLAYLIST_ID,
					title: 'Winter swims',
					channelId: CHANNEL_ID,
					channelTitle: 'Cold Water Club',
					itemCount: 12,
				},
			},
			{ type: 'playlist', playlist: { id: PLAYLIST_ID.replace('5d', '6e'), title: 'Untitled list' } },
		],
	},
];

describe('search results of every kind', () => {
	it('show channels and playlists on cards that open their pages', async () => {
		const { wrapper } = await visit('/search?q=cold', MIXED);

		expect(wrapper.findAll('main .card-link').map((link) => link.attributes('href'))).toStrictEqual([
			'/@coldwaterclub',
			`/channel/${CHANNEL_ID.replace('0b', '1c')}`,
			`/playlist/${PLAYLIST_ID}`,
			`/playlist/${PLAYLIST_ID.replace('5d', '6e')}`,
		]);
		expect(wrapper.get('.channel-card .facts').text()).toBe('@coldwaterclub1.2K subscribers');
		expect(wrapper.findAll('.channel-card img')).toHaveLength(1);
		expect(wrapper.findAll('.playlist-card .duration').map((badge) => badge.text())).toStrictEqual(['12 videos']);
		expect(wrapper.findAll('.playlist-card .secondary').map((owner) => owner.text())).toStrictEqual([
			'Playlist by Cold Water Club',
			'Playlist',
		]);
	});

	it('show a channel without an avatar by its initial, hidden from screen readers as the title is in the link', async () => {
		const { wrapper } = await visit('/search?q=cold', MIXED);
		const initial = wrapper.get('.channel-card .initial');

		expect([initial.text(), initial.attributes('aria-hidden')]).toStrictEqual(['N', 'true']);
	});
});

describe('search results, by kind', () => {
	it('take the kind from the address, and say which kind is shown', async () => {
		const { wrapper, searches } = await visit('/search?q=rye&type=channel', MIXED);

		expect(searches()).toStrictEqual(['rye | channel | ']);
		expect(wrapper.findAll('.kind').map((kind) => kind.attributes('href'))).toStrictEqual([
			'/search?q=rye',
			'/search?q=rye&type=video',
			'/search?q=rye&type=channel',
			'/search?q=rye&type=playlist',
		]);
		expect(wrapper.get('.kind[aria-current="page"]').text()).toBe('Channels');
	});

	it('search again for the kind chosen', async () => {
		const { wrapper, searches } = await visit('/search?q=rye', MIXED, MIXED);
		await wrapper.findAll('.kind')[3]?.trigger('click');
		await flushPromises();

		expect(searches()).toStrictEqual(['rye |  | ', 'rye | playlist | ']);
		expect(wrapper.get('.kind[aria-current="page"]').text()).toBe('Playlists');
	});

	it('take a kind they do not know as every kind', async () => {
		const { wrapper, searches } = await visit('/search?q=rye&type=person', MIXED);

		expect(searches()).toStrictEqual(['rye |  | ']);
		expect(wrapper.get('.kind[aria-current="page"]').text()).toBe('All');
	});
});
