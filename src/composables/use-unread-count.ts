import { type Ref, shallowRef } from 'vue';

import { useApi } from '@/api/plugin';
import { useRefreshWhileInView } from '@/composables/use-refresh-while-in-view';
import { useSession } from '@/session/plugin';

interface UnreadCount {
	/** How many notifications are unread, as last asked; 0 until the first answer. */
	readonly count: Readonly<Ref<number>>;
	/** Asks for the count again, as after the inbox changed it. */
	readonly refresh: () => Promise<void>;
}

/**
 * The signed-in viewer's unread notification count, for a badge: asked for at once, every minute while the page is in
 * view, and whenever the viewer comes back to it. A failed answer keeps the last count.
 */
export const useUnreadCount = (): UnreadCount => {
	const count = shallowRef(0);
	const api = useApi();
	const session = useSession();

	const refresh = async (): Promise<void> => {
		try {
			await session.ready;
			({ count: count.value } = await api.notifications.getUnreadCount());
		} catch {
			// The badge is a hint: the next refresh tries again.
		}
	};

	// The badge is served from a counter, cheaply: it is asked for again every minute while in view.
	useRefreshWhileInView(() => {
		void refresh();
	});
	void refresh();
	return { count, refresh };
};
