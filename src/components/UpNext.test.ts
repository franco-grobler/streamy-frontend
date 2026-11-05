import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem, video } from '@/api/testing/fixtures';
import { HTTP_OK } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import UpNext from '@/components/UpNext.vue';
import { memoryRouter } from '@/router/testing';

const VIDEO_ID = video().id;
const OTHER_ID = '9d8e7f60-5a4b-4c3d-9e2f-1a0b9c8d7e6f';

/** Up next for the fixture video, with its related videos answered with `answers` in turn. */
const mountUpNext = async (...answers: readonly Answer[]): Promise<VueWrapper> => {
	const { wrapper } = await mountWithApi({ [`/videos/${VIDEO_ID}/related`]: answers }, () =>
		mount(UpNext, { props: { videoId: VIDEO_ID }, global: { plugins: [memoryRouter()] } }),
	);
	return wrapper;
};

describe('up next', () => {
	it('lists the videos related to this one, as cards that open them', async () => {
		const wrapper = await mountUpNext([
			HTTP_OK,
			{ items: [feedItem({ videoId: OTHER_ID, title: 'Winter sea, 6 a.m.' })], nextCursor: 'more' },
		]);

		expect(wrapper.get('aside h2').text()).toBe('Up next');
		expect(wrapper.findAll('.video-card h2').map((title) => title.text())).toStrictEqual(['Winter sea, 6 a.m.']);
		expect(wrapper.get('.video-card a').attributes('href')).toBe(`/watch/${OTHER_ID}`);
		expect(wrapper.get('button.more').text()).toBe('Show more videos');
	});

	it('says so when there is nothing to suggest', async () => {
		const wrapper = await mountUpNext([HTTP_OK, { items: [] }]);
		expect(wrapper.get('aside h2 + p').text()).toBe('Nothing to suggest for this video yet.');
	});
});
