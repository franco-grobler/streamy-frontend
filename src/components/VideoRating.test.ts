import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { video, videoStats } from '@/api/testing/fixtures';
import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import VideoRating from '@/components/VideoRating.vue';
import { mountWithSession } from '@/session/testing';

const VIDEO_ID = video().id;
const RATING_PATH = `/videos/${VIDEO_ID}/rating`;
const WATCH_PATH = `/watch/${VIDEO_ID}`;

/** The rating of the fixture video, by a viewer signed in unless `signedIn` is false, its saves answered `answers`. */
const mountRating = async (
	{ viewerRating, signedIn = true }: { readonly viewerRating?: 'like' | 'dislike'; readonly signedIn?: boolean },
	...answers: readonly Answer[]
): Promise<Awaited<ReturnType<typeof mountWithSession>>> => {
	const stats = viewerRating === undefined ? videoStats() : { ...videoStats(), viewerRating };
	return mountWithSession({ [RATING_PATH]: answers }, { path: WATCH_PATH, signedIn }, () =>
		mount(VideoRating, { props: { videoId: VIDEO_ID, stats } }),
	);
};

/** Whether each button, like then dislike, is pressed. */
const pressed = (wrapper: VueWrapper): readonly (string | undefined)[] =>
	wrapper.findAll('button').map((button) => button.attributes('aria-pressed'));

const press = async (wrapper: VueWrapper, label: 'Like' | 'Dislike'): Promise<void> => {
	const button = wrapper.findAll('button').find((candidate) => candidate.text().startsWith(label));
	await button?.trigger('click');
};

const answered = (viewerRating?: 'like' | 'dislike', likes = 1260): Answer => [
	HTTP_OK,
	viewerRating === undefined ? { ...videoStats(), likes } : { ...videoStats(), likes, viewerRating },
];

describe('video rating', () => {
	it('shows the likes, and which button the viewer pressed', async () => {
		const { wrapper } = await mountRating({ viewerRating: 'like' });

		expect(wrapper.get('button').text()).toBe('Like 1.3K');
		expect(pressed(wrapper)).toStrictEqual(['true', 'false']);
	});

	it('likes at once, then shows what the API counted', async () => {
		const { wrapper, sentRequests, sentBodies } = await mountRating({}, answered('like', 1300));
		await press(wrapper, 'Like');
		expect(pressed(wrapper)).toStrictEqual(['true', 'false']);

		await flushPromises();
		expect(sentRequests().map((request) => request.method)).toStrictEqual(['PUT']);
		await expect(sentBodies()).resolves.toStrictEqual([{ rating: 'like' }]);
		expect(wrapper.get('.count').text()).toBe('1.3K');
	});

	it('takes a like back when pressed again', async () => {
		const { wrapper, sentRequests } = await mountRating({ viewerRating: 'like' }, answered(undefined, 1249));
		await press(wrapper, 'Like');
		await flushPromises();

		expect(sentRequests().map((request) => request.method)).toStrictEqual(['DELETE']);
		expect(pressed(wrapper)).toStrictEqual(['false', 'false']);
	});

	it('moves from a like to a dislike', async () => {
		const { wrapper, sentBodies } = await mountRating({ viewerRating: 'like' }, answered('dislike', 1249));
		await press(wrapper, 'Dislike');
		await flushPromises();

		await expect(sentBodies()).resolves.toStrictEqual([{ rating: 'dislike' }]);
		expect(pressed(wrapper)).toStrictEqual(['false', 'true']);
	});
});

describe('video rating, when it cannot be saved', () => {
	it('puts back what it showed, and says so', async () => {
		const { wrapper } = await mountRating({}, UNAVAILABLE);
		await press(wrapper, 'Like');
		await flushPromises();

		expect(pressed(wrapper)).toStrictEqual(['false', 'false']);
		expect(wrapper.get('.count').text()).toBe('1.3K');
		expect(wrapper.get('[role="alert"]').text()).toBe('Your rating could not be saved. Try again.');
	});

	it('saves one rating at a time', async () => {
		const { wrapper, sentRequests } = await mountRating({}, answered('like'));
		await press(wrapper, 'Like');
		await press(wrapper, 'Dislike');
		await flushPromises();

		expect(sentRequests()).toHaveLength(1);
	});

	it('asks a signed-out viewer to sign in first, and to come back here after', async () => {
		const { wrapper, whenSignInAsked, sentRequests } = await mountRating({ signedIn: false });
		await press(wrapper, 'Like');
		await flushPromises();

		await expect(whenSignInAsked()).resolves.toMatchObject({ query: { next: WATCH_PATH } });
		expect(sentRequests()).toStrictEqual([]);
	});

	it('follows the counters it is given when they change', async () => {
		const { wrapper } = await mountRating({});
		await wrapper.setProps({ stats: { ...videoStats(), likes: 2, viewerRating: 'dislike' } });

		expect(wrapper.get('.count').text()).toBe('2');
		expect(pressed(wrapper)).toStrictEqual(['false', 'true']);
	});
});
