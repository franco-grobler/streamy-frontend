import { type Ref, shallowRef, watch } from 'vue';

import { type AsyncResource, useAsync } from '@/composables/use-async';

export interface HeldAsync<TData> extends AsyncResource<TData> {
	/** What last loaded, kept while the next load runs, so a report holds its frame instead of flashing empty. */
	readonly held: Readonly<Ref<TData | undefined>>;
	/**
	 * Loads again in the background, once something has loaded: what is held stays shown, and stays if the load fails,
	 * which refreshFailed says. Before then (still loading, or failed) it does nothing: that is the page's to show.
	 */
	readonly refresh: () => Promise<void>;
	/** When what is held arrived. */
	readonly heldAt: Readonly<Ref<Date | undefined>>;
	/** Whether the last refresh failed, leaving what is held as it was. */
	readonly refreshFailed: Readonly<Ref<boolean>>;
}

/** As useAsync, holding what last loaded while `load` runs again for what `reloadOn` reads, or to refresh it. */
export const useHeldAsync = <TData>(load: () => Promise<TData>, reloadOn: () => unknown): HeldAsync<TData> => {
	const resource = useAsync(load, reloadOn);
	const held = shallowRef<TData>();
	const heldAt = shallowRef<Date>();
	const refreshFailed = shallowRef(false);
	const hold = (data: TData): void => {
		held.value = data;
		heldAt.value = new Date();
		refreshFailed.value = false;
	};
	watch(resource.state, (state) => {
		if (state.status === 'ready') {
			hold(state.data);
		}
	});
	const refresh = async (): Promise<void> => {
		if (resource.state.value.status !== 'ready') {
			return;
		}
		try {
			hold(await load());
		} catch {
			refreshFailed.value = true;
		}
	};
	return { ...resource, held, heldAt, refreshFailed, refresh };
};
