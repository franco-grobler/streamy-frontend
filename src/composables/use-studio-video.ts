import { computed, type ComputedRef, shallowRef } from 'vue';

import { useApi } from '@/api/plugin';
import type { Video } from '@/api/types';
import { type AsyncResource, useAsync } from '@/composables/use-async';
import type { DeepReadonly } from '@/lib/deep-readonly';

/** The edit page's parts change the video only as its owner may: they take useOwnerOnly from here, with their types. */
export { useOwnerOnly } from '@/composables/use-owner-only';

/** What each part of the edit page takes: the video as it now stands. */
export interface VideoEditorProps {
	readonly video: DeepReadonly<Video>;
}

/** What a part of the edit page that changes the video says: the video as the change left it. */
export interface VideoEditorEmits {
	saved: [video: Video];
}

/** The video being edited, loaded, and kept as each edit leaves it. */
export interface StudioVideo extends AsyncResource<Video> {
	/** The video as it now stands: as last saved, or as loaded; none while it loads. */
	readonly video: ComputedRef<DeepReadonly<Video> | undefined>;
	/** Takes `saved`, what the API answered to an edit, as the video as it now stands. */
	readonly save: (saved: DeepReadonly<Video>) => void;
}

/** The creator's video `id`, to edit: loaded once, then kept as each edit leaves it. */
export const useStudioVideo = (id: () => string): StudioVideo => {
	const api = useApi();
	const { state, reload } = useAsync(async () => api.video.getVideo(id()), id);
	const saved = shallowRef<DeepReadonly<Video>>();
	const video = computed(() => saved.value ?? (state.value.status === 'ready' ? state.value.data : undefined));
	return {
		state,
		reload,
		video,
		save: (edited) => {
			saved.value = edited;
		},
	};
};
