import { describe, expect, it } from 'vitest';

import { channel, feedItem, listedChannel } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, listing, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import { pressButton } from '@/components/testing';
import { type Visit, visitAs } from '@/session/testing';

const EMPTY: Answer = [HTTP_OK, { items: [] }];
const CHANNEL_PATH = `/channels/${channel().id}`;
/** A subscription as the list gives it when the channels could not be described just then: without its channel. */
const SUBSCRIPTION = {
	id: '4d3c2b1a-0f9e-4d8c-8b7a-695847362514',
	channelId: channel().id,
	subscribedAt: '2026-10-01T09:00:00Z',
};
const DESCRIBED = { ...SUBSCRIPTION, channel: listedChannel() };

/** The page, signed in, with no new videos, the subscriptions answered by `pages` and the channel by `channelAnswers`. */
const visitChannels = async (pages: readonly Answer[], ...channelAnswers: readonly Answer[]): Promise<Visit> =>
	visitAs(true, '/subscriptions', {
		'/feed/subscriptions': [EMPTY],
		'/users/me/subscriptions': pages,
		[CHANNEL_PATH]: channelAnswers,
	});

describe('subscriptions page', () => {
	it('shows the latest videos from subscribed channels, then the channels, each as subscribed to', async () => {
		const { wrapper, sent } = await visitAs(true, '/subscriptions', {
			'/feed/subscriptions': [listing(feedItem())],
			'/users/me/subscriptions': [listing(DESCRIBED)],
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

	it('says what each part will hold before there is anything in it', async () => {
		const { wrapper } = await visitChannels([EMPTY]);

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

describe("subscriptions page, the channels' list", () => {
	it('shows each channel as its subscription describes it, without looking it up', async () => {
		const { wrapper, sent } = await visitChannels([listing(DESCRIBED)]);

		expect(wrapper.get('.byline .avatar').attributes('src')).toBe(channel().avatarUrl);
		expect(wrapper.get('.byline .name a').attributes('href')).toBe('/@coldwaterclub');
		expect(wrapper.get('.byline .handle').text()).toBe('@coldwaterclub');
		expect(sent()).not.toContain(`GET ${CHANNEL_PATH}`);
	});

	it('looks each channel up when the list could not describe them', async () => {
		const { wrapper, sent } = await visitChannels([listing(SUBSCRIPTION)], [HTTP_OK, channel()]);

		expect(wrapper.get('.byline .name').text()).toBe('Cold Water Club');
		expect(sent()).toContain(`GET ${CHANNEL_PATH}`);
	});

	it.each([
		['is gone', [HTTP_NOT_FOUND, { message: 'Not found.' }] as const, 'This channel is no longer available.'],
		['cannot be loaded', UNAVAILABLE, "This channel couldn't be loaded. Open it"],
	])('says so, rather than leave a blank row, for a channel looked up that %s', async (_case, answer, said) => {
		const { wrapper } = await visitChannels([listing(SUBSCRIPTION)], answer);
		expect(wrapper.get('.byline').text()).toBe(said);
	});

	it('offers more, rather than say there are none, after a page whose channels were all left out', async () => {
		const { wrapper } = await visitChannels([[HTTP_OK, { items: [], nextCursor: 'c2' }], listing(DESCRIBED)]);
		expect(wrapper.text()).not.toContain("You don't subscribe to any channels yet.");

		await pressButton(wrapper, 'Show more channels');
		expect(wrapper.get('.byline .name').text()).toBe('Cold Water Club');
	});
});
