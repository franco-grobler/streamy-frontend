import { describe, expect, it, vi } from 'vitest';

import { readSubscribedChannels, type SubscriptionCalls } from '@/lib/subscriptions';

const CHANNEL_ID = '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e';
const OTHERS = ['5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b'];

/** The subscriptions call, answering with a page per entry of `pages`, each listing those channels' subscriptions. */
const listing = (...pages: readonly (readonly string[])[]): SubscriptionCalls => {
	const listSubscriptions = vi.fn<SubscriptionCalls['listSubscriptions']>();
	for (const [index, channelIds] of pages.entries()) {
		const items = channelIds.map((channelId) => ({
			id: `s-${channelId}`,
			channelId,
			subscribedAt: '2026-10-01T09:00:00Z',
		}));
		listSubscriptions.mockResolvedValueOnce(
			index === pages.length - 1 ? { items } : { items, nextCursor: `page-${String(index + 2)}` },
		);
	}
	return { listSubscriptions };
};

describe(readSubscribedChannels, () => {
	it('reads the subscribed channels from page to page, and says that was all of them', async () => {
		const calls = listing(OTHERS, [CHANNEL_ID]);

		await expect(readSubscribedChannels(calls)).resolves.toStrictEqual({
			channelIds: new Set([...OTHERS, CHANNEL_ID]),
			complete: true,
		});
		expect(calls.listSubscriptions).toHaveBeenLastCalledWith({ limit: 100, cursor: 'page-2' });
	});

	it('stops after ten pages, saying it did not read them all', async () => {
		const calls = listing(...Array.from({ length: 11 }, () => OTHERS));

		await expect(readSubscribedChannels(calls)).resolves.toMatchObject({ complete: false });
		expect(calls.listSubscriptions).toHaveBeenCalledTimes(10);
	});
});
