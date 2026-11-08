import type { EngagementApi } from '@/api/domains/engagement-api.gen';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { MAX_PAGE_SIZE, MAX_PAGES } from '@/lib/read-pages';

/** The call that lists the viewer's subscriptions. */
export type SubscriptionCalls = Pick<EngagementApi, 'listSubscriptions'>;

type Subscription = Awaited<ReturnType<SubscriptionCalls['listSubscriptions']>>['items'][number];

/** The channels the viewer subscribes to, as far as they could be read, and whether that was all of them. */
export interface SubscribedChannels {
	readonly channelIds: ReadonlySet<string>;
	/** False when the reading stopped at its cap with more left: a channel not among them may still be subscribed to. */
	readonly complete: boolean;
}

/**
 * The channels the viewer subscribes to, read a page of the most the API allows at a time, for at most `pagesLeft`
 * pages. TODO(franco-grobler/streamy-backend#12): the API can't be asked about one channel, hence reading them all.
 */
export const readSubscribedChannels = async (
	calls: SubscriptionCalls,
	cursor?: string,
	pagesLeft = MAX_PAGES,
): Promise<SubscribedChannels> => {
	const page = await calls.listSubscriptions({ limit: MAX_PAGE_SIZE, ...(cursor === undefined ? {} : { cursor }) });
	const items: readonly DeepReadonly<Subscription>[] = page.items;
	const here = items.map((subscription) => subscription.channelId);
	if (page.nextCursor === undefined || pagesLeft === 1) {
		return { channelIds: new Set(here), complete: page.nextCursor === undefined };
	}
	const rest = await readSubscribedChannels(calls, page.nextCursor, pagesLeft - 1);
	return { channelIds: new Set([...here, ...rest.channelIds]), complete: rest.complete };
};
