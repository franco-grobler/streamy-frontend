import { onScopeDispose, type Ref, shallowRef, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';

export interface LeaveGuard {
	/** Whether the viewer is being asked whether to leave: the page's dialog is open while it is. */
	readonly asking: Ref<boolean>;
	/** Answers the question: leave, or stay. Closing the dialog any other way (Escape) stays. */
	readonly answer: (leave: boolean) => void;
}

/**
 * Asks before the viewer leaves the page while `busy()` says something would be lost: the browser's own warning for a
 * reload or a closed tab (`beforeunload`), and a question of the page's for a link within the app, which waits for the
 * answer. Only for a page rendered by the router.
 */
export const useLeaveGuard = (busy: () => boolean): LeaveGuard => {
	const asking = shallowRef(false);
	const decision: { settle?: (leave: boolean) => void } = {};
	const answer = (leave: boolean): void => {
		decision.settle?.(leave);
		delete decision.settle;
		asking.value = false;
	};
	const warn = (event: Readonly<Event>): void => {
		if (busy()) {
			event.preventDefault();
		}
	};
	globalThis.addEventListener('beforeunload', warn);
	onScopeDispose(() => {
		globalThis.removeEventListener('beforeunload', warn);
	});
	watch(asking, (open) => {
		if (!open) {
			answer(false);
		}
	});
	onBeforeRouteLeave(async () => {
		if (!busy()) {
			return true;
		}
		const { promise, resolve } = Promise.withResolvers<boolean>();
		decision.settle = resolve;
		asking.value = true;
		return promise;
	});
	return { asking, answer };
};
