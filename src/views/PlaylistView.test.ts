import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import {
	channel,
	playlist,
	playlistAnswer,
	playlistItem,
	playlistVideoId,
	playlistVideoRoutes,
} from '@/api/testing/fixtures';
import { AGE_RESTRICTED, HTTP_NO_CONTENT, HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import { stubApi } from '@/api/testing/stub-api';
import { type Answer, paramsOf, type Routes } from '@/api/testing/stub-fetch';
import { entryTitles, failureHeading, SESSION_CONTROLS, showMore, tryAgain } from '@/components/testing';
import { sessionAt } from '@/session/testing';
import PlaylistView from '@/views/PlaylistView.vue';

const PLAYLIST_ID = playlist().id;
const PLAYLIST_PATH = `/playlists/${PLAYLIST_ID}`;
const NO_SUCH_VIDEO: Answer = [HTTP_NOT_FOUND, { message: 'No such video.' }];
const ITEMS_PATH = `/playlists/${PLAYLIST_ID}/items`;

/** The page, for someone signed in or not, with the API answering from `routes`. */
const mountPlaylist = async (routes: Routes, signedIn = false): Promise<MountedWithApi> => {
	const { plugins } = await sessionAt(PLAYLIST_PATH, signedIn);
	return mountWithApi({ [`/channels/${channel().id}`]: [[HTTP_OK, channel()]], ...routes }, () =>
		mount(PlaylistView, { props: { id: PLAYLIST_ID }, global: { plugins: [...plugins], stubs: SESSION_CONTROLS } }),
	);
};

/** The page for a playlist answered with `answers` in turn, and nothing else. */
const withPlaylist = async (...answers: readonly Answer[]): Promise<MountedWithApi> =>
	mountPlaylist({ [PLAYLIST_PATH]: answers });

/** The page for the fixture playlist of two videos, all answered. */
const twoSwims = async (): Promise<MountedWithApi> =>
	mountPlaylist({ [PLAYLIST_PATH]: [playlistAnswer(2)], ...playlistVideoRoutes(2) });

describe('playlist page', () => {
	it('says it is loading until the playlist arrives', async () => {
		const { plugins } = await sessionAt(PLAYLIST_PATH, false);
		const wrapper = mount(PlaylistView, {
			props: { id: PLAYLIST_ID },
			global: { plugins: [...plugins, stubApi({}).plugin], stubs: SESSION_CONTROLS },
		});
		expect(wrapper.text()).toBe('Loading the playlist…');
	});

	it('shows the title, owner, count and description, and titles the document', async () => {
		const { wrapper } = await twoSwims();

		expect(wrapper.get('h1').text()).toBe('Winter swims');
		expect(wrapper.get('.byline').text()).toContain('Cold Water Club');
		expect(wrapper.get('.facts').text()).toBe('2 videos');
		expect(wrapper.get('.as-typed').text()).toBe(playlist().description);
		expect(document.title).toBe('Winter swims · Streamy');
	});

	it('lists its videos in order, numbered, each opening the video within the playlist', async () => {
		const { wrapper } = await twoSwims();

		expect(wrapper.findAll('.position').map((position) => position.text())).toStrictEqual(['1', '2']);
		expect(entryTitles(wrapper)).toStrictEqual(['Swim 1', 'Swim 2']);
		expect(wrapper.get('h3 a').attributes('href')).toBe(`/watch/${playlistVideoId(1)}?list=${PLAYLIST_ID}`);
	});

	it.each([
		['unlisted', 'Unlisted'],
		['private', 'Private'],
	])('says when it is %s', async (visibility, mark) => {
		const { wrapper } = await withPlaylist(playlistAnswer(0, undefined, { visibility }));
		expect(wrapper.findAll('.facts span').map((fact) => fact.text())).toStrictEqual(['0 videos', mark]);
	});

	it('says so when it has no videos', async () => {
		const { wrapper } = await withPlaylist(playlistAnswer(0));
		expect(wrapper.text()).toContain('This playlist has no videos yet.');
	});
});

describe('playlist page items', () => {
	it('asks for more from where the first page ended', async () => {
		const { wrapper, sentRequests } = await mountPlaylist({
			[PLAYLIST_PATH]: [playlistAnswer(1, 'after-1')],
			[ITEMS_PATH]: [[HTTP_OK, { items: [playlistItem(2, playlistVideoId(2))] }]],
			...playlistVideoRoutes(2),
		});
		await showMore(wrapper);

		expect(paramsOf(sentRequests(), ['cursor', 'limit'], ITEMS_PATH)).toStrictEqual(['after-1 | ']);
		expect(entryTitles(wrapper)).toStrictEqual(['Swim 1', 'Swim 2']);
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
		[
			'hidden by restricted mode',
			AGE_RESTRICTED,
			'This video is age-restricted, and restricted mode hides it from you.',
		],
	])('says so of a video %s when it is asked for', async (_case, videoAnswer, message) => {
		const { wrapper } = await mountPlaylist({
			[PLAYLIST_PATH]: [playlistAnswer(1)],
			[`/videos/${playlistVideoId(1)}`]: [videoAnswer],
		});
		expect(wrapper.get('.playlist-entry p').text()).toBe(message);
	});
});

const VIEWER_ID = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';
/** The profile of whoever is signed in. */
const VIEWER: Answer = [
	HTTP_OK,
	{ id: VIEWER_ID, createdAt: playlist().createdAt, updatedAt: playlist().createdAt, displayName: 'Ada Swims' },
];

/** The page for the fixture playlist of two videos, all answered, signed in or not, with `overrides` to the playlist. */
const twoSwimsFor = async (
	signedIn: boolean,
	overrides: Readonly<Record<string, unknown>>,
	routes: Routes = {},
): Promise<MountedWithApi> =>
	mountPlaylist(
		{
			'/users/me': [VIEWER],
			[PLAYLIST_PATH]: [playlistAnswer(2, undefined, overrides)],
			...playlistVideoRoutes(2),
			...routes,
		},
		signedIn,
	);

describe('playlist page, for whoever made it', () => {
	it('offers to move and remove its videos, and counts one fewer once one is removed', async () => {
		const first = playlistItem(1, playlistVideoId(1));
		const { wrapper } = await twoSwimsFor(
			true,
			{ ownerId: VIEWER_ID },
			{ [`${ITEMS_PATH}/${first.id}`]: [[HTTP_NO_CONTENT]] },
		);
		expect(wrapper.findAll('.entry-controls')).toHaveLength(2);

		await wrapper.get(`#remove-${first.id}`).trigger('click');
		await flushPromises();
		expect(wrapper.get('.facts').text()).toBe('1 video');
		expect(entryTitles(wrapper)).toStrictEqual(['Swim 2']);
	});

	it.each([
		['to someone else', true, { ownerId: '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d' }],
		['to someone signed out, made by no one known', false, {}],
		['on Liked videos, which follow what the viewer likes', true, { ownerId: VIEWER_ID, kind: 'liked' }],
	] as const)('offers no changes %s', async (_case, signedIn, overrides) => {
		const { wrapper } = await twoSwimsFor(signedIn, overrides);
		expect(wrapper.find('.entry-controls').exists()).toBe(false);
	});
});

describe('playlist page, when the playlist cannot be shown', () => {
	it('says a missing or private playlist is not available', async () => {
		const { wrapper } = await withPlaylist([HTTP_NOT_FOUND, { message: 'No such playlist.' }]);
		expect(wrapper.get('h1').text()).toBe("This playlist isn't available");
	});

	it('offers to load it again after any other failure', async () => {
		const { wrapper } = await withPlaylist(UNAVAILABLE, playlistAnswer(0));
		expect(failureHeading(wrapper)).toBe('The playlist could not be loaded');

		await tryAgain(wrapper);
		expect(wrapper.get('h1').text()).toBe('Winter swims');
	});
});
