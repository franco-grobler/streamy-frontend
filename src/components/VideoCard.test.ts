import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { feedItem } from '@/api/testing/fixtures';
import type { FeedItem } from '@/api/types';
import VideoCard from '@/components/VideoCard.vue';
import { memoryRouter } from '@/router/testing';

const NOW = new Date('2026-10-30T18:00:00Z');

const mountCard = (item: Readonly<FeedItem>): VueWrapper =>
	mount(VideoCard, { props: { item, now: NOW }, global: { plugins: [memoryRouter()] } });

describe('video card', () => {
	it('shows the thumbnail, length, title, channel, views and age', () => {
		const wrapper = mountCard(feedItem());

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
		const wrapper = mountCard(item);

		expect(wrapper.get('h2').text()).toBe('Untitled');
		expect(wrapper.find('img').exists()).toBe(false);
		expect(wrapper.find('.duration').exists()).toBe(false);
		expect(wrapper.find('.channel').exists()).toBe(false);
		expect(wrapper.find('.meta').exists()).toBe(false);
	});

	it('opens the video from its title, which names the one link the card has', () => {
		const wrapper = mountCard(feedItem());
		const links = wrapper.findAll('a');

		expect(links).toHaveLength(1);
		expect(links[0]?.attributes('href')).toBe('/watch/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6');
		expect(links[0]?.text()).toBe('Night swim in the Atlantic');
	});
});
