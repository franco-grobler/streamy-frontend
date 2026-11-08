import { onScopeDispose, type Ref, shallowRef } from 'vue';

import { useApi } from '@/api/plugin';
import { useSession } from '@/session/plugin';

/** How often the count is asked for again while the page is in view: the badge is served from a counter, cheaply. */
const REFRESH_MS = 60_000;

interface UnreadCount {
	/** How many notifications are unread, as last asked; 0 until the first answer. */
	readonly count: Readonly<Ref<number>>;
	/** Asks for the count again, as after the inbox changed it. */
	readonly refresh: () => Promise<void>;
}

/**
 * Calls `refresh` every minute while the page is in view, and whenever the viewer comes back to it, until the component
 * using it goes. Coming back is `visibilitychange` alone: `focus` fires too on a tab switch, and would ask twice.
 */
const refreshWhileInView = (refresh: () => void): void => {
	const whenInView = (): void => {
		if (document.visibilityState === 'visible') {
			refresh();
		}
	};
	const stopping = new AbortController();
	const { signal } = stopping;
	const timer = setInterval(whenInView, REFRESH_MS);
	signal.addEventListener('abort', () => {
		clearInterval(timer);
	});
	document.addEventListener('visibilitychange', whenInView, { signal });
	onScopeDispose(() => {
		stopping.abort();
	});
};

/**
 * The signed-in viewer's unread notification count, for a badge: asked for at once, every minute while the page is in
 * view, and whenever the viewer comes back to it. A failed answer keeps the last count.
 */
export const useUnreadCount = (): UnreadCount => {
	const api = useApi();
	const session = useSession();
	const count = shallowRef(0);

	const refresh = async (): Promise<void> => {
		try {
			await session.ready;
			({ count: count.value } = await api.notifications.getUnreadCount());
		} catch {
			// The badge is a hint: the next refresh tries again.
		}
	};

	refreshWhileInView(() => {
		void refresh();
	});
	void refresh();
	return { count, refresh };
};
