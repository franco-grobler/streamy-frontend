import { describe, expect, it } from 'vitest';

import { channel, feedItem } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import { visitAs } from '@/session/testing';

const EMPTY: Answer = [HTTP_OK, { items: [] }];
const SUBSCRIPTION = {
	id: '4d3c2b1a-0f9e-4d8c-8b7a-695847362514',
	channelId: channel().id,
	subscribedAt: '2026-10-01T09:00:00Z',
};

describe('subscriptions page', () => {
	it('shows the latest videos from subscribed channels, then the channels, each as subscribed to', async () => {
		const { wrapper, sent } = await visitAs(true, '/subscriptions', {
			'/feed/subscriptions': [[HTTP_OK, { items: [feedItem()] }]],
			'/users/me/subscriptions': [[HTTP_OK, { items: [SUBSCRIPTION] }]],
			[`/channels/${channel().id}`]: [[HTTP_OK, channel()]],
		});

		expect(wrapper.findAll('h2:not(.card-title)').map((heading) => heading.text())).toStrictEqual([
			'Latest videos',
			'Channels',
		]);
		expect(wrapper.get('.video-card h2').text()).toBe('Night swim in the Atlantic');
		expect(wrapper.get('.byline .name').text()).toBe('Cold Water Club');
		// Its button knows from the page, and doesn't read the subscriptions again.
		expect(wrapper.get('.byline button').attributes('aria-pressed')).toBe('true');
		expect(sent().filter((request) => request === 'GET /users/me/subscriptions')).toHaveLength(1);
	});

	it.each([
		['is gone', [HTTP_NOT_FOUND, { message: 'Not found.' }] as const, 'This channel is no longer available.'],
		['cannot be loaded', UNAVAILABLE, "This channel couldn't be loaded. Open it"],
	])('says so, rather than leave a blank row, for a channel that %s', async (_case, answer, said) => {
		const { wrapper } = await visitAs(true, '/subscriptions', {
			'/feed/subscriptions': [EMPTY],
			'/users/me/subscriptions': [[HTTP_OK, { items: [SUBSCRIPTION] }]],
			[`/channels/${channel().id}`]: [answer],
		});

		expect(wrapper.get('.byline').text()).toBe(said);
	});

	it('says what each part will hold before there is anything in it', async () => {
		const { wrapper } = await visitAs(true, '/subscriptions', {
			'/feed/subscriptions': [EMPTY],
			'/users/me/subscriptions': [EMPTY],
		});

		expect(wrapper.findAll('h2 + p').map((paragraph) => paragraph.text())).toStrictEqual([
			'New videos from the channels you subscribe to appear here.',
			"You don't subscribe to any channels yet.",
		]);
	});

	it('sends someone signed out to sign in first', async () => {
		const { wrapper } = await visitAs(false, '/subscriptions');
		expect(wrapper.get('h1').text()).toBe('Sign in');
	});
});
