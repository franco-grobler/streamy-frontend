import { type Ref, shallowRef } from 'vue';

import { useSignInFirst } from '@/composables/use-sign-in-first';

export interface OptimisticChange {
	/** Whether the last change could not be saved, and was put back. */
	readonly failed: Readonly<Ref<boolean>>;
	/**
	 * Makes a change the viewer asked for, once they are signed in: `show` shows it at once and returns how to put it
	 * back, and `save` saves it. A change asked for while another is saving is ignored, so answers cannot arrive out of
	 * order.
	 */
	readonly change: (show: () => () => void, save: () => Promise<void>) => Promise<void>;
}

/** For what a signed-in viewer changes with a press, such as a like or a subscription: shown first, saved after. */
export const useOptimisticChange = (): OptimisticChange => {
	const signInFirst = useSignInFirst();
	const failed = shallowRef(false);
	let saving = false;
	const change = async (show: () => () => void, save: () => Promise<void>): Promise<void> => {
		if (saving || !signInFirst()) {
			return;
		}
		saving = true;
		failed.value = false;
		const putBack = show();
		try {
			await save();
		} catch {
			putBack();
			failed.value = true;
		} finally {
			saving = false;
		}
	};
	return { failed, change };
};
