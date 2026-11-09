import { useApi } from '@/api/plugin';
import type { Channel, ChannelSummary } from '@/api/types';
import { type AsyncResource, useAsync } from '@/composables/use-async';
import type { DeepReadonly } from '@/lib/deep-readonly';

/** A channel by its id, from a component's setup: loaded at once, and again whenever `channelId` reads another. */
export const useChannel = (channelId: () => string): AsyncResource<Channel> => {
	const api = useApi();
	return useAsync(async () => api.users.getChannel(channelId()), channelId);
};

/**
 * The channel a row of a list shows, from a component's setup: the one `carried` reads, as the list described it, which
 * costs no request. A list that could not describe its channels just then carries none, and the row looks its own up by
 * `channelId` instead. Either can read another later, as a row re-rendered with fresh data does, and the row follows.
 */
export const useListedChannel = (
	channelId: () => string,
	carried: () => DeepReadonly<ChannelSummary> | undefined,
): AsyncResource<DeepReadonly<ChannelSummary>> => {
	const api = useApi();
	return useAsync(
		async () => carried() ?? api.users.getChannel(channelId()),
		() => [channelId(), carried()],
	);
};
