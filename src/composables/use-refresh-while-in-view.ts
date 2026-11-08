import { onScopeDispose } from 'vue';

/** How often figures served cheaply (an unread counter, the realtime window) are asked for again while in view. */
export const REFRESH_MS = 60_000;

/**
 * Calls `refresh` every `everyMs` while the page is in view, and whenever the viewer comes back to it, until the
 * component using it goes. Coming back is `visibilitychange` alone: `focus` fires too on a tab switch, and would ask
 * twice.
 */
export const useRefreshWhileInView = (refresh: () => void, everyMs = REFRESH_MS): void => {
	const whenInView = (): void => {
		if (document.visibilityState === 'visible') {
			refresh();
		}
	};
	const stopping = new AbortController();
	const { signal } = stopping;
	const timer = setInterval(whenInView, everyMs);
	signal.addEventListener('abort', () => {
		clearInterval(timer);
	});
	document.addEventListener('visibilitychange', whenInView, { signal });
	onScopeDispose(() => {
		stopping.abort();
	});
};
