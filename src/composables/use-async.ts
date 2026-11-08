import { type Ref, shallowRef, watch } from 'vue';

/** Where an asynchronous load is: still going, done with its data, or failed with its error. */
export type AsyncState<TData> =
	| { readonly status: 'loading' }
	| { readonly status: 'ready'; readonly data: TData }
	| { readonly status: 'error'; readonly error: unknown };

export interface AsyncResource<TData> {
	readonly state: Readonly<Ref<AsyncState<TData>>>;
	/** Loads again from the start, as after a failure. */
	readonly reload: () => Promise<void>;
}

/**
 * Starts `load` at once, and tracks it as an AsyncState a template can switch on.
 *
 * `reloadOn` reads what the load depends on, such as a route parameter: when it changes, the load starts again. Only
 * the latest load may settle the state, so a slow answer for the previous video never replaces the current one.
 */
export const useAsync = <TData>(load: () => Promise<TData>, reloadOn?: () => unknown): AsyncResource<TData> => {
	const state = shallowRef<AsyncState<TData>>({ status: 'loading' });
	let latest = 0;
	const reload = async (): Promise<void> => {
		latest += 1;
		const attempt = latest;
		state.value = { status: 'loading' };
		try {
			const data = await load();
			if (attempt === latest) {
				state.value = { status: 'ready', data };
			}
		} catch (error) {
			if (attempt === latest) {
				state.value = { status: 'error', error };
			}
		}
	};
	// Started now, not awaited: the state says how it is going.
	void reload();
	if (reloadOn !== undefined) {
		watch(reloadOn, () => {
			void reload();
		});
	}
	return { state, reload };
};
