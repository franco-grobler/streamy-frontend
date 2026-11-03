import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem } from '@/api/testing/fixtures';
import VideoCard from '@/components/VideoCard.vue';

const NOW = new Date('2026-10-30T18:00:00Z');

describe('video card', () => {
	it('shows the thumbnail, length, title, channel, views and age', () => {
		const wrapper = mount(VideoCard, { props: { item: feedItem(), now: NOW } });

		expect(wrapper.get('.thumbnail').attributes()).toMatchObject({
			src: 'https://cdn.streamy.test/thumbnails/night-swim.webp',
			alt: '',
		});
		expect(wrapper.get('.duration').text()).toBe('12:34');
		expect(wrapper.get('h2').text()).toBe('Night swim in the Atlantic');
		expect(wrapper.get('.channel').text()).toBe('Cold Water Club');
		expect(wrapper.findAll('.meta span').map((part) => part.text())).toStrictEqual(['12.4K views', '3 days ago']);
	});

	it('leaves out what the feed did not supply', () => {
		const item = { videoId: feedItem().videoId, title: 'Untitled' };
		const wrapper = mount(VideoCard, { props: { item, now: NOW } });

		expect(wrapper.get('h2').text()).toBe('Untitled');
		expect(wrapper.find('img').exists()).toBe(false);
		expect(wrapper.find('.duration').exists()).toBe(false);
		expect(wrapper.find('.channel').exists()).toBe(false);
		expect(wrapper.find('.meta').exists()).toBe(false);
	});
});
