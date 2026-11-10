import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, type Mock, vi } from 'vitest';

import { playback, video } from '@/api/testing/fixtures';
import {
	AGE_RESTRICTED,
	HTTP_CONFLICT,
	HTTP_CREATED,
	HTTP_FORBIDDEN,
	HTTP_NOT_FOUND,
	HTTP_NO_CONTENT,
	HTTP_OK,
	HTTP_UNAVAILABLE,
} from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import { stubApi } from '@/api/testing/stub-api';
import { type Answer, type Routes, callsOf } from '@/api/testing/stub-fetch';
import VideoPlayer from '@/components/VideoPlayer.vue';
import { attachStream, type Detach, type Stream } from '@/lib/attach-stream';
import { routerAt } from '@/router/testing';

vi.mock(import('@/lib/attach-stream'));

const VIDEO_ID = video().id;
const OTHER_ID = '9d8e7f60-5a4b-4c3d-9e2f-1a0b9c8d7e6f';
const POSTER = video().thumbnailUrl;
const PLAYBACK_PATH = `/playback/${VIDEO_ID}`;

/** The fixture video's playback, answered with `answers` in turn. */
const answering = (...answers: readonly Answer[]): Routes => ({ [PLAYBACK_PATH]: answers });

/** The fixture video's playback, with the viewer's last position at `positionSeconds`. */
const resumingAt = (positionSeconds: number): Routes =>
	answering([HTTP_OK, { ...playback(), resumePosition: { positionSeconds } }]);

/** The fixture video's playback, answered once. */
const PLAYABLE = answering([HTTP_OK, playback()]);

const INTERRUPTED = 'The video stopped loading. Check your connection and try again.';

/** What the player says has gone wrong. */
const alertOf = (wrapper: VueWrapper): string => wrapper.get('[role="alert"] p').text();

/** Lets every stream attach, and returns the detach each gives back. */
const streamsAttach = (): Mock<Detach> => {
	const detach = vi.fn<Detach>();
	vi.mocked(attachStream).mockReset().mockResolvedValue(detach);
	return detach;
};

/** The stream the player last asked to play. */
const lastStream = (): Stream | undefined => vi.mocked(attachStream).mock.lastCall?.[1];

interface PlayerProps {
	readonly videoId: string;
	readonly poster?: string | undefined;
	readonly autoplay?: boolean;
}

const WITH_POSTER: PlayerProps = { videoId: VIDEO_ID, poster: POSTER };

interface RenderedPlayer {
	readonly wrapper: VueWrapper;
	/** Every request the player has sent, as `METHOD /path`. */
	readonly sent: () => readonly string[];
}

/** The player, the fixture video by default, as it first renders. */
const renderPlayer = (routes: Routes, props: PlayerProps = WITH_POSTER): RenderedPlayer => {
	const { plugin, sentRequests } = stubApi(routes);
	return {
		wrapper: mount(VideoPlayer, { props, global: { plugins: [plugin] } }),
		sent: () => callsOf(sentRequests()),
	};
};

/** The player for the fixture video, once its requests have settled. */
const mountPlayer = async (routes: Routes): Promise<VueWrapper> => {
	const { wrapper } = renderPlayer(routes);
	await flushPromises();
	return wrapper;
};

describe('video player', () => {
	it('shows the poster until it knows how to play the video', () => {
		const { wrapper } = renderPlayer(PLAYABLE);

		expect(wrapper.get('img').attributes()).toMatchObject({ src: POSTER, alt: '' });
		expect(wrapper.find('video').exists()).toBe(false);
	});

	it('shows only the stage for a video without a poster', () => {
		const { wrapper } = renderPlayer(PLAYABLE, { videoId: VIDEO_ID });
		expect(wrapper.find('img').exists()).toBe(false);
	});

	it('plays the stream in a video with controls, over the poster', async () => {
		streamsAttach();
		const wrapper = await mountPlayer(PLAYABLE);
		const element = wrapper.get('video');

		expect(element.attributes()).toMatchObject({ controls: '', poster: POSTER, crossorigin: 'anonymous' });
		expect(attachStream).toHaveBeenCalledWith(
			element.element,
			expect.objectContaining({ url: playback().hlsManifestUrl }),
		);
	});

	it('offers its captions, and says which were generated', async () => {
		streamsAttach();
		const wrapper = await mountPlayer(PLAYABLE);
		const tracks = wrapper.findAll('track').map((track) => track.attributes());

		expect(tracks).toMatchObject([
			{ kind: 'captions', srclang: 'en', label: 'English', src: playback().captions?.[0]?.url },
			{ kind: 'captions', srclang: 'pt-BR', label: 'Português (Brasil) (auto-generated)' },
		]);
	});

	it.each([
		['from the start for a first viewing', PLAYABLE, 0],
		['where the viewer left off', resumingAt(300), 300],
		['from the start when the viewer had all but finished', resumingAt(740), 0],
	])('starts %s', async (_case, routes, startAt) => {
		streamsAttach();
		await mountPlayer(routes);
		expect(lastStream()?.startAt).toBe(startAt);
	});
});

describe('video player, in restricted mode', () => {
	it('says an age-restricted video is hidden by restricted mode, leading to the setting, with no "Try again"', async () => {
		const router = await routerAt('/');
		const { wrapper } = await mountWithApi(answering(AGE_RESTRICTED), () =>
			mount(VideoPlayer, { props: WITH_POSTER, global: { plugins: [router] } }),
		);

		expect(alertOf(wrapper)).toBe('This video is age-restricted, and restricted mode hides it from you.');
		expect(wrapper.get('[role="alert"] a').attributes('href')).toBe('/settings/account');
		expect(wrapper.find('[role="alert"] button').exists()).toBe(false);
	});
});

describe('video player, when it cannot play', () => {
	it.each([
		[HTTP_FORBIDDEN, "You don't have access to this video.", false],
		[HTTP_NOT_FOUND, "This video isn't available.", false],
		[HTTP_CONFLICT, 'This video is still being processed. Try again in a few minutes.', true],
		[HTTP_UNAVAILABLE, 'The video could not be loaded. Check your connection and try again.', true],
	])('answers a %d with "%s"', async (status, message, canRetry) => {
		const wrapper = await mountPlayer(answering([status, { message: 'Refused.' }]));

		expect(alertOf(wrapper)).toBe(message);
		expect(wrapper.find('button').exists()).toBe(canRetry);
		expect(wrapper.get('img').attributes('src')).toBe(POSTER);
	});

	it('answers an API it could not reach as it does a 503', async () => {
		// With no answer for the playback, the stubbed fetch fails as it would offline.
		const wrapper = await mountPlayer({});
		expect(alertOf(wrapper)).toBe('The video could not be loaded. Check your connection and try again.');
	});

	it('says so when the browser cannot play the stream', async () => {
		// Reset, the mock attaches nothing, as attachStream does in a browser that cannot play HLS.
		vi.mocked(attachStream).mockReset();
		const wrapper = await mountPlayer(PLAYABLE);

		expect(alertOf(wrapper)).toContain("This browser can't play the video.");
		expect(wrapper.find('button').exists()).toBe(false);
	});

	it('says so when hls.js cannot be downloaded', async () => {
		vi.mocked(attachStream).mockReset().mockRejectedValue(new TypeError('Failed to fetch dynamically imported module'));
		const wrapper = await mountPlayer(PLAYABLE);
		expect(alertOf(wrapper)).toBe(INTERRUPTED);
	});

	it('says so when the video element fails', async () => {
		streamsAttach();
		const wrapper = await mountPlayer(PLAYABLE);
		await wrapper.get('video').trigger('error');
		expect(alertOf(wrapper)).toBe(INTERRUPTED);
	});
});

describe('video player, as the stream comes and goes', () => {
	it('stops the stream when it fails, and asks for a new one on "Try again"', async () => {
		const detach = streamsAttach();
		const wrapper = await mountPlayer(answering([HTTP_OK, playback()], [HTTP_OK, playback()]));
		lastStream()?.onFatal();
		await flushPromises();
		expect(detach).toHaveBeenCalledOnce();

		await wrapper.get('button').trigger('click');
		await flushPromises();
		expect(attachStream).toHaveBeenCalledTimes(2);
		expect(wrapper.find('[role="alert"]').exists()).toBe(false);
	});

	it('stops the stream when the player goes', async () => {
		const detach = streamsAttach();
		const wrapper = await mountPlayer(PLAYABLE);
		wrapper.unmount();
		await flushPromises();
		expect(detach).toHaveBeenCalledOnce();
	});

	it('plays the other video when it changes', async () => {
		const detach = streamsAttach();
		const wrapper = await mountPlayer({
			...PLAYABLE,
			[`/playback/${OTHER_ID}`]: [[HTTP_OK, playback(OTHER_ID)]],
		});
		await wrapper.setProps({ videoId: OTHER_ID });
		await flushPromises();

		expect(detach).toHaveBeenCalledOnce();
		expect(lastStream()?.url).toBe(playback(OTHER_ID).hlsManifestUrl);
	});
});

describe('video player, reporting the viewing', () => {
	it('reports the viewing: a session opens when the video plays, and ends when the player goes', async () => {
		streamsAttach();
		const session = {
			id: 'c0ffee00-1b2c-4d3e-8f40-516273849a0b',
			videoId: VIDEO_ID,
			startedAt: '2026-11-02T07:00:00Z',
		};
		const { wrapper, sent } = renderPlayer({
			...PLAYABLE,
			'/playback/sessions': [[HTTP_CREATED, session]],
			[`/playback/sessions/${session.id}`]: [[HTTP_NO_CONTENT]],
		});
		await flushPromises();
		await wrapper.get('video').trigger('playing');
		await flushPromises();
		wrapper.unmount();
		await flushPromises();

		expect(sent()).toStrictEqual([
			`GET ${PLAYBACK_PATH}`,
			'POST /playback/sessions',
			`DELETE /playback/sessions/${session.id}`,
		]);
	});
});

describe('video player, starting and ending', () => {
	it('starts by itself when asked to, and says when the video has ended', async () => {
		streamsAttach();
		const { wrapper } = renderPlayer(PLAYABLE, { ...WITH_POSTER, autoplay: true });
		await flushPromises();
		await wrapper.get('video').trigger('ended');

		expect(wrapper.get('video').attributes()).toHaveProperty('autoplay');
		expect(wrapper.emitted('ended')).toHaveLength(1);
	});
});
