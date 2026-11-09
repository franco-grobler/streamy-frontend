import { computed, type ComputedRef } from 'vue';

import { useViewerAsync } from '@/composables/use-viewer-async';

/**
 * Whether what `ownerId()` names belongs to the signed-in viewer: a playlist's owner is a user, as the viewer's own
 * profile is. Signed out, nothing does, and no request is made.
 */
export const useViewerOwns = (ownerId: () => string | undefined): ComputedRef<boolean> => {
	const { state } = useViewerAsync(async (api) => api.users.getOwnProfile());
	return computed(
		() => state.value.status === 'ready' && state.value.data !== undefined && state.value.data.id === ownerId(),
	);
};
