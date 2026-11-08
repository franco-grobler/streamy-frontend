import { type Ref, shallowRef } from 'vue';

import { isNotFound } from '@/api/api-error';

/** Where a removal is: not asked for, under way, done, or refused. */
type RemovalState = 'none' | 'removing' | 'removed' | 'failed';

/** How a removal is put to the viewer: the button's label, once done, and the subject of a refusal. */
export interface RemovalWords {
	readonly ask: string;
	readonly done: string;
	readonly failed: string;
}

export interface Removal {
	readonly state: Readonly<Ref<RemovalState>>;
	/** Why the last removal was refused; nothing until one is. */
	readonly error: Readonly<Ref<unknown>>;
	/** Removes, unless that is under way or done; after a refusal, tries again. */
	readonly request: () => Promise<void>;
}

/**
 * Removes something from one of the viewer's lists with `remove`, once, and tracks how that went. A 404 means it is
 * gone already (removed in another tab, say), which is what was asked for.
 */
export const useRemoval = (remove: () => Promise<unknown>): Removal => {
	const state = shallowRef<RemovalState>('none');
	const refusal = shallowRef<unknown>();
	const request = async (): Promise<void> => {
		if (state.value === 'removing' || state.value === 'removed') {
			return;
		}
		state.value = 'removing';
		try {
			await remove();
			state.value = 'removed';
		} catch (error) {
			refusal.value = error;
			state.value = isNotFound(error) ? 'removed' : 'failed';
		}
	};
	return { state, error: refusal, request };
};
