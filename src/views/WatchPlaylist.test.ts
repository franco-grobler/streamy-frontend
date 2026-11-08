import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import type { Router } from 'vue-router';

import {
	channel,
	playlist,
	playlistItem,
	playlistItems,
	playlistVideoId,
	video,
	videoStats,
} from '@/api/testing/fixtures';
import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import { type Answer, paramsOf, type Routes } from '@/api/testing/stub-fetch';
import VideoPlayer from '@/components/VideoPlayer.vue';
import { routerAt } from '@/router/testing';
import WatchView from '@/views/WatchView.vue';

const PLAYLIST_ID = playlist().id;
const PLAYLIST_PATH = `/playlists/${PLAYLIST_ID}`;
const ITEMS_PATH = `/playlists/${PLAYLIST_ID}/items`;

/** The fixture playlist of `count` videos, its first page holding all of them unless `firstPage` says fewer. */
const playlistAnswer = (count: number, firstPage = count, nextCursor?: string): Answer => [
	HTTP_OK,
	{
		playlist: playlist(count),
		items: {
			items: playlistItems(firstPage),
			nextCursor,
		},
	},
];

/** Everything the page asks for while watching the video at `position` (from 1) of a playlist of `count`. */
const watching = (position: number, count: number): Routes => {
	const current = playlistVideoId(position);
	const routes: Record<string, Answer[]> = {
		[`/videos/${current}/stats`]: [[HTTP_OK, videoStats({ videoId: current })]],
		[`/channels/${channel().id}`]: [[HTTP_OK, channel()]],
	};
	for (let index = 1; index <= count; index += 1) {
		const id = playlistVideoId(index);
		// The video being watched is asked for twice: by the page, and by its entry in the panel.
		routes[`/videos/${id}`] =
			index === position
				? [
						[HTTP_OK, video(id)],
						[HTTP_OK, video(id)],
					]
				: [[HTTP_OK, video(id)]];
	}
	return routes;
};

interface Watching extends MountedWithApi {
	readonly router: Router;
}

/** The watch page for the video at `position` of the fixture playlist, with the API answering from `routes`. */
const watchWithin = async (position: number, routes: Routes): Promise<Watching> => {
	const id = playlistVideoId(position);
	const router = await routerAt(`/watch/${id}?list=${PLAYLIST_ID}`);
	const mounted = await mountWithApi(routes, () =>
		mount(WatchView, {
			props: { id, list: PLAYLIST_ID },
			global: { plugins: [router], stubs: { VideoPlayer: true, VideoComments: true, UpNext: true, SaveVideo: true } },
		}),
	);
	return { ...mounted, router };
};

describe('watch page within a playlist', () => {
	it("shows the playlist, the video's place in it, and its neighbours", async () => {
		const { wrapper } = await watchWithin(2, { ...watching(2, 3), [PLAYLIST_PATH]: [playlistAnswer(3)] });
		const panel = wrapper.get('.playlist-panel');

		expect(panel.get('h2 a').attributes('href')).toBe(`/playlist/${PLAYLIST_ID}`);
		expect(panel.get('.heading p').text()).toBe('2 of 3');
		expect(panel.findAll('nav a').map((link) => [link.text(), link.attributes('href')])).toStrictEqual([
			['Previous', `/watch/${playlistVideoId(1)}?list=${PLAYLIST_ID}`],
			['Next', `/watch/${playlistVideoId(3)}?list=${PLAYLIST_ID}`],
		]);
		expect(panel.get('[aria-current="true"] .position').text()).toBe('2');
	});

	it('starts the video by itself, and moves on to the next when it ends', async () => {
		const { wrapper, router } = await watchWithin(2, { ...watching(2, 3), [PLAYLIST_PATH]: [playlistAnswer(3)] });
		const player = wrapper.getComponent(VideoPlayer);
		expect(player.props()).toMatchObject({ autoplay: true });

		player.vm.$emit('ended');
		await vi.waitFor(() => {
			expect(router.currentRoute.value.fullPath).toBe(`/watch/${playlistVideoId(3)}?list=${PLAYLIST_ID}`);
		});
	});

	it('stays on the last video when it ends', async () => {
		const { wrapper, router } = await watchWithin(2, { ...watching(2, 2), [PLAYLIST_PATH]: [playlistAnswer(2)] });
		wrapper.getComponent(VideoPlayer).vm.$emit('ended');
		await flushPromises();

		expect(router.currentRoute.value.fullPath).toBe(`/watch/${playlistVideoId(2)}?list=${PLAYLIST_ID}`);
		expect(wrapper.find('nav a').text()).toBe('Previous');
	});
});

describe('watch page within a long playlist', () => {
	it('reads the rest of the playlist past its first page, to find the video', async () => {
		const { wrapper, sentRequests } = await watchWithin(3, {
			...watching(3, 3),
			[PLAYLIST_PATH]: [playlistAnswer(3, 2, 'after-2')],
			[ITEMS_PATH]: [[HTTP_OK, { items: [playlistItem(3, playlistVideoId(3))] }]],
		});

		expect(paramsOf(sentRequests(), ['cursor', 'limit'], ITEMS_PATH)).toStrictEqual(['after-2 | 100']);
		expect(wrapper.get('.heading p').text()).toBe('3 of 3');
	});

	it('reads no more than ten more pages of a vast playlist', async () => {
		const morePages = Array.from({ length: 11 }, (): Answer => [HTTP_OK, { items: [], nextCursor: 'more' }]);
		const { sentRequests } = await watchWithin(1, {
			...watching(1, 1),
			[PLAYLIST_PATH]: [playlistAnswer(1, 1, 'more')],
			[ITEMS_PATH]: morePages,
		});

		expect(paramsOf(sentRequests(), ['cursor'], ITEMS_PATH)).toHaveLength(10);
	});
});

describe('watch page within a playlist it cannot use', () => {
	it.each([
		['cannot be loaded', UNAVAILABLE],
		['does not hold the video', playlistAnswer(1)],
	])('plays the video on its own when the playlist %s, and stays when it ends', async (_case, answer) => {
		const { wrapper, router } = await watchWithin(2, { ...watching(2, 2), [PLAYLIST_PATH]: [answer] });
		wrapper.getComponent(VideoPlayer).vm.$emit('ended');
		await flushPromises();

		expect(wrapper.find('.playlist-panel').exists()).toBe(false);
		expect(router.currentRoute.value.path).toBe(`/watch/${playlistVideoId(2)}`);
	});
});
