import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem } from '@/api/testing/fixtures';
import type { FeedItem } from '@/api/types';
import VideoCard from '@/components/VideoCard.vue';
import { withRouter } from '@/router/testing';

const NOW = new Date('2026-10-30T18:00:00Z');

const mountCard = (item: Readonly<FeedItem>): VueWrapper =>
	mount(VideoCard, { props: { item, now: NOW }, ...withRouter() });

describe('video card', () => {
	it('shows the thumbnail, length, title, channel, views and age', () => {
		const wrapper = mountCard(feedItem());

		expect(wrapper.get('.video-thumbnail .image').attributes()).toMatchObject({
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
		const wrapper = mountCard(item);

		expect(wrapper.get('h2').text()).toBe('Untitled');
		expect(wrapper.find('img').exists()).toBe(false);
		expect(wrapper.find('.duration').exists()).toBe(false);
		expect(wrapper.find('.channel').exists()).toBe(false);
		expect(wrapper.find('.meta').exists()).toBe(false);
	});

	it('opens the video from its title, and the channel from its name', () => {
		const wrapper = mountCard(feedItem());

		expect(wrapper.get('.card-title a').attributes('href')).toBe('/watch/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6');
		expect(wrapper.get('.channel a').attributes('href')).toBe('/channel/0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e');
		expect(wrapper.get('.channel a').text()).toBe('Cold Water Club');
	});

	it('names a channel it cannot link, when the feed gave its title but not its id', () => {
		const { channelId: _unknown, ...item } = feedItem();
		const wrapper = mountCard(item);

		expect(wrapper.get('.channel').text()).toBe('Cold Water Club');
		expect(wrapper.find('.channel a').exists()).toBe(false);
	});
});
