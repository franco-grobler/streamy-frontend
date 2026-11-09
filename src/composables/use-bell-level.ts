import { isNoSuch } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import { type AsyncResource, useAsync } from '@/composables/use-async';
import type { ChannelLevel } from '@/lib/notifications';

/**
 * The bell level the viewer set for one channel, from a component's setup: loaded at once, and again whenever
 * `channelId` reads another. A channel with no level of its own follows their default, which the API answers with a 404
 * and its `not_found` problem document: that is "default", not a failure.
 *
 * One request per channel, which is fine for a short list of subscriptions. TODO(franco-grobler/streamy-backend#36):
 * read the levels of a page of channels at once, for a long list.
 */
export const useBellLevel = (channelId: () => string): AsyncResource<ChannelLevel> => {
	const api = useApi();
	return useAsync(async () => {
		try {
			const { level } = await api.notifications.getNotificationLevel(channelId());
			return level;
		} catch (error) {
			if (isNoSuch(error)) {
				return 'default';
			}
			throw error;
		}
	}, channelId);
};
