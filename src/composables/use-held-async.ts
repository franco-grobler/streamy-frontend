import { type Ref, shallowRef, watch } from 'vue';

import { type AsyncResource, useAsync } from '@/composables/use-async';

export interface HeldAsync<TData> extends AsyncResource<TData> {
	/** What last loaded, kept while the next load runs, so a report holds its frame instead of flashing empty. */
	readonly held: Readonly<Ref<TData | undefined>>;
}

/** As useAsync, holding what last loaded while `load` runs again for what `reloadOn` reads. */
export const useHeldAsync = <TData>(load: () => Promise<TData>, reloadOn: () => unknown): HeldAsync<TData> => {
	const resource = useAsync(load, reloadOn);
	const held = shallowRef<TData>();
	watch(resource.state, (state) => {
		if (state.status === 'ready') {
			held.value = state.data;
		}
	});
	return { ...resource, held };
};
