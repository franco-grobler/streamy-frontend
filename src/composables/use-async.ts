import { type Ref, shallowRef } from 'vue';

/** Where an asynchronous load is: still going, done with its data, or failed with its error. */
type AsyncState<TData> =
	| { readonly status: 'loading' }
	| { readonly status: 'ready'; readonly data: TData }
	| { readonly status: 'error'; readonly error: unknown };

export interface AsyncResource<TData> {
	readonly state: Readonly<Ref<AsyncState<TData>>>;
	/** Loads again from the start, as after a failure. */
	readonly reload: () => Promise<void>;
}

/** Starts `load` at once, and tracks it as an AsyncState a template can switch on. */
export const useAsync = <TData>(load: () => Promise<TData>): AsyncResource<TData> => {
	const state = shallowRef<AsyncState<TData>>({ status: 'loading' });
	const reload = async (): Promise<void> => {
		state.value = { status: 'loading' };
		try {
			state.value = { status: 'ready', data: await load() };
		} catch (error) {
			state.value = { status: 'error', error };
		}
	};
	// Started now, not awaited: the state says how it is going.
	void reload();
	return { state, reload };
};
