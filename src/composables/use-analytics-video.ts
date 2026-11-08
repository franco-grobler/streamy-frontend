import { computed, type ComputedRef } from 'vue';

import { useApi } from '@/api/plugin';
import type { Video } from '@/api/types';
import { useAsync } from '@/composables/use-async';
import { useOwnChannel } from '@/composables/use-own-channel';

/** What a video's analytics page can show of its video, as far as it knows. */
type AnalyticsVideoState =
	| { readonly status: 'loading' }
	| { readonly status: 'failed'; readonly thing: 'channel' | 'video'; readonly error: unknown }
	| { readonly status: 'no-channel' }
	| { readonly status: 'not-yours'; readonly video: Video }
	| { readonly status: 'ready'; readonly video: Video };

export interface AnalyticsVideo {
	readonly state: ComputedRef<AnalyticsVideoState>;
	/** Loads again whatever failed. */
	readonly reload: () => Promise<void>;
}

/**
 * The video a video's analytics page is about, `id`, loaded once for the whole page, and whether it is on the channel
 * this browser knows as the viewer's: only then are its reports asked for. One that doesn't exist (or is private to
 * someone else, which the API reports the same way) is said once rather than by every report. One on another channel is
 * said as such, and the viewer's channel kept: only the address was wrong.
 */
export const useAnalyticsVideo = (id: () => string): AnalyticsVideo => {
	const api = useApi();
	const own = useOwnChannel();
	const loaded = useAsync(async () => api.video.getVideo(id()), id);
	const state = computed((): AnalyticsVideoState => {
		const [mine, video] = [own.state.value, loaded.state.value];
		if (mine.status === 'error') {
			return { status: 'failed', thing: 'channel', error: mine.error };
		}
		if (video.status === 'error') {
			return { status: 'failed', thing: 'video', error: video.error };
		}
		if (mine.status === 'loading' || video.status === 'loading') {
			return { status: 'loading' };
		}
		if (mine.data.channel === undefined) {
			return { status: 'no-channel' };
		}
		return { status: mine.data.channel.id === video.data.channelId ? 'ready' : 'not-yours', video: video.data };
	});
	const reload = async (): Promise<void> => {
		await Promise.all([
			own.state.value.status === 'error' ? own.reload() : undefined,
			loaded.state.value.status === 'error' ? loaded.reload() : undefined,
		]);
	};
	return { state, reload };
};
