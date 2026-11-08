import { useApi } from '@/api/plugin';
import type { Channel } from '@/api/types';
import { type AsyncResource, useAsync } from '@/composables/use-async';

/** A channel by its id, from a component's setup: loaded at once, and again whenever `channelId` reads another. */
export const useChannel = (channelId: () => string): AsyncResource<Channel> => {
	const api = useApi();
	return useAsync(async () => api.users.getChannel(channelId()), channelId);
};
