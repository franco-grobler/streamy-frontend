import { computed, type ComputedRef, type Ref, shallowRef } from 'vue';

import { useApi } from '@/api/plugin';
import { type AsyncResource, useAsync } from '@/composables/use-async';

type Api = ReturnType<typeof useApi>;
type Categories = Awaited<ReturnType<Api['video']['listCategories']>>;
type Feed = Awaited<ReturnType<Api['feed']['getTrendingFeed']>>;

/** Which category trending shows: all, the one named, or why the one asked for can't be shown. */
type Shown =
	| { readonly kind: 'all' }
	| { readonly kind: 'category'; readonly name: string }
	| { readonly kind: 'unknown' | 'unavailable' };

export interface Trending {
	/** Trending, with which category it shows. */
	readonly state: AsyncResource<{ readonly shown: Shown; readonly feed: Feed }>['state'];
	/** The categories, for the filter. */
	readonly categories: AsyncResource<Categories>['state'];
	/** The category shown, by name, once known. */
	readonly named: ComputedRef<string | undefined>;
	/** Loads trending again, and the categories too when they failed, so the filter comes back with it. */
	readonly tryAgain: () => Promise<void>;
}

/**
 * The categories: one request, shared by the filter and the lookup of a slug, and asked again only after one has
 * failed, so a blip never disables the filter for as long as the page lives.
 */
const useCategories = (
	api: Api,
): {
	readonly categories: AsyncResource<Categories>['state'];
	readonly fetchCategories: () => Promise<Categories>;
	readonly reloadFailedCategories: () => void;
} => {
	const request: Ref<Promise<Categories> | undefined> = shallowRef();
	const fetchCategories = async (): Promise<Categories> => {
		request.value ??= api.video.listCategories();
		try {
			return await request.value;
		} catch (error) {
			request.value = undefined;
			throw error;
		}
	};
	const { state: categories, reload } = useAsync(fetchCategories);
	const reloadFailedCategories = (): void => {
		if (categories.value.status === 'error') {
			void reload();
		}
	};
	return { categories, fetchCategories, reloadFailedCategories };
};

/** Trending, narrowed to the category whose slug `category()` reads, such as the address's; every category when none. */
export const useTrending = (category: () => string | undefined): Trending => {
	const api = useApi();
	const { categories, fetchCategories, reloadFailedCategories } = useCategories(api);

	/** The category `slug` names, or why it can't be told apart; the list is asked for again if it last failed. */
	const shownFor = async (slug: string): Promise<{ readonly shown: Shown; readonly id?: string }> => {
		reloadFailedCategories();
		try {
			const { items } = await fetchCategories();
			const found = items.find((item: Readonly<{ slug: string }>) => item.slug === slug);
			return found === undefined
				? { shown: { kind: 'unknown' } }
				: { shown: { kind: 'category', name: found.name }, id: found.id };
		} catch {
			return { shown: { kind: 'unavailable' } };
		}
	};

	const { state, reload } = useAsync(async () => {
		const slug = category();
		// Every category's trending needs no list: it starts at once.
		if (slug === undefined) {
			return { shown: { kind: 'all' } as const, feed: await api.feed.getTrendingFeed() };
		}
		const { shown, id } = await shownFor(slug);
		return { shown, feed: await api.feed.getTrendingFeed(id === undefined ? {} : { categoryId: id }) };
	}, category);

	const named = computed(() =>
		state.value.status === 'ready' && state.value.data.shown.kind === 'category'
			? state.value.data.shown.name
			: undefined,
	);
	const tryAgain = async (): Promise<void> => {
		reloadFailedCategories();
		await reload();
	};
	return { state, categories, named, tryAgain };
};
