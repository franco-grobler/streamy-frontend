import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import { channel, video, videoStats } from '@/api/testing/fixtures';
import { AGE_RESTRICTED, HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Routes } from '@/api/testing/stub-fetch';
import { failureHeading, tryAgain, WATCH_PAGE_PARTS } from '@/components/testing';
import VideoPlayer from '@/components/VideoPlayer.vue';
import { withRouterAndApi } from '@/router/testing';
import { watchPage, type Watching } from '@/views/testing';
import WatchView from '@/views/WatchView.vue';

const VIDEO_ID = video().id;
const OTHER_ID = '9d8e7f60-5a4b-4c3d-9e2f-1a0b9c8d7e6f';
const VIDEO_PATH = `/videos/${VIDEO_ID}`;
const STATS_PATH = `/videos/${VIDEO_ID}/stats`;
const CHANNEL_PATH = `/channels/${channel().id}`;

/** The player, the comments, up next, saving and rating have their own tests and their own data: here, stand-ins. */
const PLAYER_STUB = WATCH_PAGE_PARTS;

/** Every request the page makes for a video, answered. */
const answered = (id = VIDEO_ID): Routes => ({
	[`/videos/${id}`]: [[HTTP_OK, video(id)]],
	[`/videos/${id}/stats`]: [[HTTP_OK, videoStats({ videoId: id })]],
	[CHANNEL_PATH]: [[HTTP_OK, channel()]],
});

/** The watch page for the fixture video, with the API answering from `routes`, once its requests have settled. */
const mountWatch = async (routes: Routes): Promise<Watching> => watchPage(routes, VIDEO_ID);

describe('watch page', () => {
	it('says it is loading until the video arrives', () => {
		const { global } = withRouterAndApi(answered());
		const wrapper = mount(WatchView, { props: { id: VIDEO_ID }, global: { ...global, stubs: PLAYER_STUB } });
		expect(wrapper.get('[role="status"]').text()).toBe('Loading the video…');
	});

	it('asks for the video, its counters and its channel', async () => {
		const { sent } = await mountWatch(answered());
		expect(sent().toSorted()).toStrictEqual([`GET ${CHANNEL_PATH}`, `GET ${VIDEO_PATH}`, `GET ${STATS_PATH}`]);
	});

	it('titles the document after the video', async () => {
		await mountWatch(answered());
		expect(document.title).toBe('Night swim in the Atlantic · Streamy');
	});

	it('loads the other video when the route moves to it', async () => {
		const { wrapper, sent } = await mountWatch({ ...answered(), ...answered(OTHER_ID) });
		await wrapper.setProps({ id: OTHER_ID });
		await flushPromises();

		expect(sent()).toStrictEqual(expect.arrayContaining([`GET /videos/${OTHER_ID}`, `GET /videos/${OTHER_ID}/stats`]));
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

	it('shows the views, the age, a way to rate it and the description', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-10-30T18:00:00Z'));
		onTestFinished(() => {
			vi.useRealTimers();
		});
		const { wrapper } = await mountWatch(answered());

		expect(wrapper.findAll('.meta > *').map((part) => part.text())).toStrictEqual(['12.4K views', '3 days ago']);
		expect(wrapper.getComponent({ name: 'VideoRating' }).props()).toStrictEqual({
			videoId: VIDEO_ID,
			stats: videoStats(),
		});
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
		expect(wrapper.findComponent({ name: 'VideoRating' }).exists()).toBe(false);
	});

	it('says a missing or private video is not available, and links home', async () => {
		const { wrapper } = await mountWatch({ [VIDEO_PATH]: [[HTTP_NOT_FOUND, { message: 'No such video.' }]] });

		expect(wrapper.get('h1').text()).toBe("This video isn't available");
		expect(wrapper.get('a').attributes('href')).toBe('/');
	});

	it('says an age-restricted video is hidden by restricted mode, and leads to the setting', async () => {
		const { wrapper } = await mountWatch({ [VIDEO_PATH]: [AGE_RESTRICTED] });

		expect([wrapper.get('h1').text(), wrapper.get('h1 + p').text()]).toStrictEqual([
			'This video is age-restricted',
			'Restricted mode hides age-restricted videos from you.',
		]);
		expect(wrapper.get('a').attributes('href')).toBe('/settings/account');
		expect(wrapper.find('[role="alert"]').exists()).toBe(false);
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
