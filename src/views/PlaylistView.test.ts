import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel, playlist, playlistItem, playlistVideoId, video } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import { stubApi } from '@/api/testing/stub-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import PageProblem from '@/components/PageProblem.vue';
import { memoryRouter, withRouter } from '@/router/testing';
import PlaylistView from '@/views/PlaylistView.vue';

const PLAYLIST_ID = playlist().id;
const PLAYLIST_PATH = `/playlists/${PLAYLIST_ID}`;
const NO_SUCH_VIDEO: Answer = [HTTP_NOT_FOUND, { message: 'No such video.' }];
const ITEMS_PATH = `/playlists/${PLAYLIST_ID}/items`;

/**
 * The fixture playlist with `itemCount` videos and a first page of `count` items, followed by more when `nextCursor` is
 * given.
 */
const answer = (count: number, nextCursor?: string, overrides: Readonly<Record<string, unknown>> = {}): Answer => [
	HTTP_OK,
	{
		playlist: { ...playlist(count), ...overrides },
		items: {
			items: Array.from({ length: count }, (_unused, index) => playlistItem(index + 1, playlistVideoId(index + 1))),
			nextCursor,
		},
	},
];

/** Every video of the fixture playlist, from the first to `count`, answered. */
const videos = (count: number): Routes =>
	Object.fromEntries(
		Array.from({ length: count }, (_unused, index) => {
			const id = playlistVideoId(index + 1);
			return [`/videos/${id}`, [[HTTP_OK, { ...video(id), title: `Swim ${String(index + 1)}` }]]];
		}),
	);

const mountPlaylist = async (
	routes: Routes,
): Promise<{ wrapper: VueWrapper; sentRequests: () => readonly Request[] }> =>
	mountWithApi({ [`/channels/${channel().id}`]: [[HTTP_OK, channel()]], ...routes }, () =>
		mount(PlaylistView, { props: { id: PLAYLIST_ID }, ...withRouter() }),
	);

/** The page for a playlist answered with `answers` in turn, and nothing else. */
const withPlaylist = async (
	...answers: readonly Answer[]
): Promise<{ wrapper: VueWrapper; sentRequests: () => readonly Request[] }> =>
	mountPlaylist({ [PLAYLIST_PATH]: answers });

/** The page for the fixture playlist of two videos, all answered. */
const twoSwims = async (): Promise<{ wrapper: VueWrapper; sentRequests: () => readonly Request[] }> =>
	mountPlaylist({ [PLAYLIST_PATH]: [answer(2)], ...videos(2) });

const titlesOf = (wrapper: VueWrapper): readonly string[] => wrapper.findAll('h3').map((title) => title.text());

describe('playlist page', () => {
	it('says it is loading until the playlist arrives', () => {
		const wrapper = mount(PlaylistView, {
			props: { id: PLAYLIST_ID },
			global: { plugins: [memoryRouter(), stubApi({}).plugin] },
		});
		expect(wrapper.text()).toBe('Loading the playlist…');
	});

	it('shows the title, owner, count and description, and titles the document', async () => {
		const { wrapper } = await twoSwims();

		expect(wrapper.get('h1').text()).toBe('Winter swims');
		expect(wrapper.get('.byline').text()).toContain('Cold Water Club');
		expect(wrapper.get('.facts').text()).toBe('2 videos');
		expect(wrapper.get('.kept-lines').text()).toBe(playlist().description);
		expect(document.title).toBe('Winter swims · Streamy');
	});

	it('lists its videos in order, numbered, each opening the video', async () => {
		const { wrapper } = await twoSwims();

		expect(wrapper.findAll('.position').map((position) => position.text())).toStrictEqual(['1', '2']);
		expect(titlesOf(wrapper)).toStrictEqual(['Swim 1', 'Swim 2']);
		expect(wrapper.get('h3 a').attributes('href')).toBe(`/watch/${playlistVideoId(1)}`);
	});

	it.each([
		['unlisted', 'Unlisted'],
		['private', 'Private'],
	])('says when it is %s', async (visibility, mark) => {
		const { wrapper } = await withPlaylist(answer(0, undefined, { visibility }));
		expect(wrapper.findAll('.facts span').map((fact) => fact.text())).toStrictEqual(['0 videos', mark]);
	});

	it('says so when it has no videos', async () => {
		const { wrapper } = await withPlaylist(answer(0));
		expect(wrapper.text()).toContain('This playlist has no videos yet.');
	});
});

describe('playlist page items', () => {
	it('asks for more from where the first page ended', async () => {
		const { wrapper, sentRequests } = await mountPlaylist({
			[PLAYLIST_PATH]: [answer(1, 'after-1')],
			[ITEMS_PATH]: [[HTTP_OK, { items: [playlistItem(2, playlistVideoId(2))] }]],
			...videos(2),
		});
		await wrapper.get('button.more').trigger('click');
		await flushPromises();

		expect(
			sentRequests()
				.filter((request) => request.url.includes('/items'))
				.map((request) => new URL(request.url).search),
		).toStrictEqual(['?cursor=after-1']);
		expect(titlesOf(wrapper)).toStrictEqual(['Swim 1', 'Swim 2']);
	});

	it('keeps the place of a video that is gone, without asking for it', async () => {
		const gone = { ...playlistItem(1, playlistVideoId(1)), unavailable: true };
		const { wrapper, sentRequests } = await mountPlaylist({
			[PLAYLIST_PATH]: [[HTTP_OK, { playlist: playlist(1), items: { items: [gone] } }]],
		});

		expect(wrapper.get('.playlist-entry').text()).toBe('1This video is unavailable.');
		expect(sentRequests().some((request) => request.url.includes('/videos/'))).toBe(false);
	});

	it.each([
		['missing', NO_SUCH_VIDEO, 'This video is unavailable.'],
		['failing', UNAVAILABLE, 'This video could not be loaded.'],
	])('says so of a video %s when it is asked for', async (_case, videoAnswer, message) => {
		const { wrapper } = await mountPlaylist({
			[PLAYLIST_PATH]: [answer(1)],
			[`/videos/${playlistVideoId(1)}`]: [videoAnswer],
		});
		expect(wrapper.get('.playlist-entry p').text()).toBe(message);
	});
});

describe('playlist page, when the playlist cannot be shown', () => {
	it('says a missing or private playlist is not available', async () => {
		const { wrapper } = await withPlaylist([HTTP_NOT_FOUND, { message: 'No such playlist.' }]);
		expect(wrapper.get('h1').text()).toBe("This playlist isn't available");
	});

	it('offers to load it again after any other failure', async () => {
		const { wrapper } = await withPlaylist(UNAVAILABLE, answer(0));
		const problem = wrapper.getComponent(PageProblem);
		expect(problem.props()).toMatchObject({ thing: 'playlist' });

		problem.vm.$emit('retry');
		await flushPromises();
		expect(wrapper.get('h1').text()).toBe('Winter swims');
	});
});
