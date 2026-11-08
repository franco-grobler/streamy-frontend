import { computed, type ComputedRef } from 'vue';

import { useApi } from '@/api/plugin';
import { useAsync } from '@/composables/use-async';
import { useSession } from '@/session/plugin';

/**
 * Whether what `ownerId()` names belongs to the signed-in viewer: a playlist's owner is a user, as the viewer's own
 * profile is. Signed out, nothing does, and no request is made.
 */
export const useViewerOwns = (ownerId: () => string | undefined): ComputedRef<boolean> => {
	const api = useApi();
	const session = useSession();
	const { state } = useAsync(
		async () => {
			await session.ready;
			return session.signedIn.value ? api.users.getOwnProfile() : undefined;
		},
		() => session.signedIn.value,
	);
	return computed(
		() => state.value.status === 'ready' && state.value.data !== undefined && state.value.data.id === ownerId(),
	);
};
