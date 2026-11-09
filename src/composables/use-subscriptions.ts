import { computed, inject, type InjectionKey, provide, type Ref } from 'vue';

import { isNoSuch } from '@/api/api-error';
import type { EngagementApi } from '@/api/domains/engagement-api.gen';
import { useViewerAsync } from '@/composables/use-viewer-async';

/** Whether the viewer subscribes to a channel: yes, no, `unknown` when that can't be told, or undefined until asked. */
export type Subscribed = boolean | 'unknown' | undefined;

/**
 * Whether the viewer subscribes to `channelId`: the API answers with the subscription, or a 404 naming the subscription
 * when there is none. Any other 404 (a gateway's, say) can't tell, and is thrown as any other failure.
 */
const askSubscribed = async (calls: Pick<EngagementApi, 'getSubscription'>, channelId: string): Promise<boolean> => {
	try {
		await calls.getSubscription(channelId);
		return true;
	} catch (error) {
		if (isNoSuch(error, 'subscription')) {
			return false;
		}
		throw error;
	}
};

/**
 * Whether the viewer subscribes to the channel `channelId()` names, asked of the API about that one channel, and asked
 * again when they sign in or out. Signed out, they subscribe to nothing, and nothing is asked.
 *
 * Each caller asks once: a page listing many channels with a subscribe button each (search results, recommendations)
 * would make a request per row, so it should say what it knows instead, as the subscriptions page does with
 * provideAllSubscribed.
 */
export const useSubscribed = (channelId: () => string): Readonly<Ref<Subscribed>> => {
	const { state } = useViewerAsync(async (api) => askSubscribed(api.engagement, channelId()), channelId);
	return computed(() => {
		if (state.value.status === 'ready') {
			// Signed out, nothing was asked: they subscribe to nothing.
			return state.value.data ?? false;
		}
		// Until the answer comes, it isn't known; an ask that failed can't tell.
		return state.value.status === 'error' ? 'unknown' : undefined;
	});
};

const ALL_SUBSCRIBED: InjectionKey<boolean> = Symbol('every channel shown is subscribed to');

/** For a page that lists only channels the viewer subscribes to: its subscribe buttons know so, and ask nothing. */
export const provideAllSubscribed = (): void => {
	provide(ALL_SUBSCRIBED, true);
};

/** Whether the page says every channel on it is subscribed to. */
export const allSubscribed = (): boolean => inject(ALL_SUBSCRIBED, false);
