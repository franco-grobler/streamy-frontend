import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem } from '@/api/testing/fixtures';
import VideoRow from '@/components/VideoRow.vue';
import { withRouter } from '@/router/testing';

const NOW = new Date('2026-10-30T18:00:00Z');

describe('video row', () => {
	it('shows the thumbnail, the title opening the video, the channel and the age', () => {
		const wrapper: VueWrapper = mount(VideoRow, {
			props: { ...feedItem(), now: NOW },
			...withRouter(),
		});

		expect(wrapper.get('.video-thumbnail .image').attributes('src')).toBe(feedItem().thumbnailUrl);
		expect(wrapper.get('a').attributes('href')).toBe(`/watch/${feedItem().videoId}`);
		expect(wrapper.findAll('p').map((line) => line.text())).toStrictEqual(['Cold Water Club', '3 days ago']);
	});

	it('leaves out the channel and age it does not have', () => {
		const wrapper = mount(VideoRow, {
			props: { videoId: feedItem().videoId, title: 'Untitled', now: NOW },
			...withRouter(),
		});

		expect(wrapper.get('h3').text()).toBe('Untitled');
		expect(wrapper.find('p').exists()).toBe(false);
	});
});
