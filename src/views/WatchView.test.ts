import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import { channel, video, videoStats } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { stubApi } from '@/api/testing/stub-api';
import type { Routes } from '@/api/testing/stub-fetch';
import { failureHeading, tryAgain } from '@/components/testing';
import VideoPlayer from '@/components/VideoPlayer.vue';
import { routerAt, withRouterAndApi } from '@/router/testing';
import WatchView from '@/views/WatchView.vue';

const VIDEO_ID = video().id;
const OTHER_ID = '9d8e7f60-5a4b-4c3d-9e2f-1a0b9c8d7e6f';
const VIDEO_PATH = `/videos/${VIDEO_ID}`;
const STATS_PATH = `/videos/${VIDEO_ID}/stats`;
const CHANNEL_PATH = `/channels/${channel().id}`;

/** The player, the comments, up next and saving have their own tests, and ask for their own data: here, stand-ins. */
const PLAYER_STUB = { VideoPlayer: true, VideoComments: true, UpNext: true, SaveVideo: true };

/** Every request the page makes for a video, answered. */
const answered = (id = VIDEO_ID): Routes => ({
	[`/videos/${id}`]: [[HTTP_OK, video(id)]],
	[`/videos/${id}/stats`]: [[HTTP_OK, videoStats({ videoId: id })]],
	[CHANNEL_PATH]: [[HTTP_OK, channel()]],
});

/** The watch page for the fixture video, with the API answering from `routes`, once its requests have settled. */
const mountWatch = async (routes: Routes): Promise<{ wrapper: VueWrapper; paths: () => readonly string[] }> => {
	const { plugin, sentRequests } = stubApi(routes);
	// Already at the video, so no first navigation retitles the document behind the page's back.
	const plugins = [await routerAt(`/watch/${VIDEO_ID}`), plugin];
	const wrapper = mount(WatchView, { props: { id: VIDEO_ID }, global: { plugins, stubs: PLAYER_STUB } });
	await flushPromises();
	const paths = (): readonly string[] => sentRequests().map((request) => new URL(request.url).pathname);
	return { wrapper, paths };
};

describe('watch page', () => {
	it('says it is loading until the video arrives', () => {
		const { global } = withRouterAndApi(answered());
		const wrapper = mount(WatchView, { props: { id: VIDEO_ID }, global: { ...global, stubs: PLAYER_STUB } });
		expect(wrapper.get('[role="status"]').text()).toBe('Loading the video…');
	});

	it('asks for the video, its counters and its channel', async () => {
		const { paths } = await mountWatch(answered());
		expect(paths().toSorted()).toStrictEqual([CHANNEL_PATH, VIDEO_PATH, STATS_PATH]);
	});

	it('titles the document after the video', async () => {
		await mountWatch(answered());
		expect(document.title).toBe('Night swim in the Atlantic · Streamy');
	});

	it('loads the other video when the route moves to it', async () => {
		const { wrapper, paths } = await mountWatch({ ...answered(), ...answered(OTHER_ID) });
		await wrapper.setProps({ id: OTHER_ID });
		await flushPromises();

		expect(paths()).toStrictEqual(expect.arrayContaining([`/videos/${OTHER_ID}`, `/videos/${OTHER_ID}/stats`]));
		expect(wrapper.get('.meta').text()).toContain('12.4K views');
	});
});

describe('watch page content', () => {
	it('plays the video, and shows its title and channel', async () => {
		const { wrapper } = await mountWatch(answered());

		expect(wrapper.getComponent(VideoPlayer).props()).toStrictEqual({
			videoId: VIDEO_ID,
			poster: video().thumbnailUrl,
			autoplay: false,
		});
		expect(wrapper.get('h1').text()).toBe('Night swim in the Atlantic');
		expect(wrapper.get('.byline').text()).toBe('Cold Water Club@coldwaterclub');
	});

	it('shows the views, the age, the likes and the description', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-10-30T18:00:00Z'));
		onTestFinished(() => {
			vi.useRealTimers();
		});
		const { wrapper } = await mountWatch(answered());

		expect(wrapper.findAll('.meta > *').map((part) => part.text())).toStrictEqual([
			'12.4K views',
			'3 days ago',
			'1.3K likes',
		]);
		expect(wrapper.get('time').attributes('datetime')).toBe(video().publishedAt);
		expect(wrapper.get('.description').text()).toBe(video().description);
	});

	it('leaves out the poster, age and description a video does not have', async () => {
		// JSON leaves the undefined fields out of the response, as the API would.
		const bare = { ...video(), thumbnailUrl: undefined, publishedAt: undefined, description: undefined };
		const { wrapper } = await mountWatch({ ...answered(), [VIDEO_PATH]: [[HTTP_OK, bare]] });

		expect(wrapper.getComponent(VideoPlayer).props()).toStrictEqual({
			videoId: VIDEO_ID,
			poster: undefined,
			autoplay: false,
		});
		expect(wrapper.find('time').exists()).toBe(false);
		expect(wrapper.find('.description').exists()).toBe(false);
	});
});

describe('watch page, when a request fails', () => {
	it('still shows the video without the counters and channel it could not load', async () => {
		const { wrapper } = await mountWatch({ [VIDEO_PATH]: [[HTTP_OK, video()]], [STATS_PATH]: [UNAVAILABLE] });

		expect(wrapper.get('h1').text()).toBe('Night swim in the Atlantic');
		expect(wrapper.get('.byline').text()).toBe('');
		expect(wrapper.findAll('.meta > *').map((part) => part.element.tagName)).toStrictEqual(['TIME']);
	});

	it('says a missing or private video is not available, and links home', async () => {
		const { wrapper } = await mountWatch({ [VIDEO_PATH]: [[HTTP_NOT_FOUND, { message: 'No such video.' }]] });

		expect(wrapper.get('h1').text()).toBe("This video isn't available");
		expect(wrapper.get('a').attributes('href')).toBe('/');
	});

	it('reports any other failure, and loads again on "Try again"', async () => {
		const { wrapper } = await mountWatch({
			...answered(),
			[VIDEO_PATH]: [UNAVAILABLE, [HTTP_OK, video()]],
			[STATS_PATH]: [UNAVAILABLE, [HTTP_OK, videoStats()]],
		});
		expect(failureHeading(wrapper)).toBe('The video could not be loaded');
		await tryAgain(wrapper);
		expect(wrapper.get('h1').text()).toBe('Night swim in the Atlantic');
		expect(wrapper.get('.meta').text()).toContain('12.4K views');
	});
});
