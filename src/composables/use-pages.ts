import { computed, type ComputedRef, type Ref, shallowRef, watch } from 'vue';

/** One page of a list the API pages with cursors. */
export interface Page<TItem> {
	readonly items: readonly TItem[];
	/** Absent on the last page. */
	readonly nextCursor?: string | undefined;
}

/** The query that asks for a page: none for the first, the cursor the previous page gave for any other. */
export interface PageQuery {
	readonly cursor?: string;
}

type PagesStatus = 'loading' | 'ready' | 'error';

export interface Pages<TItem> {
	/** Every item loaded so far, in order. */
	readonly items: Readonly<Ref<readonly TItem[]>>;
	/** Where the latest page request is. */
	readonly status: Readonly<Ref<PagesStatus>>;
	/** Whether a page follows the ones loaded. */
	readonly hasMore: ComputedRef<boolean>;
	/** Loads the next page; after a failure, the page that failed. */
	readonly loadMore: () => Promise<void>;
	/** Replaces the items loaded so far, as the viewer reorders or removes them; the pages still to come stay as they are. */
	readonly setItems: (items: readonly TItem[]) => void;
}

/**
 * Loads a cursor-paged list a page at a time, starting with the first at once. `dependsOn` reads what the list belongs
 * to, such as a video: when it changes, the list starts again from its first page. Only the latest request may settle
 * the state, so a slow page of the previous list never lands in the current one.
 */
export const usePages = <TItem>(
	loadPage: (query: PageQuery) => Promise<Page<TItem>>,
	dependsOn: () => unknown,
): Pages<TItem> => {
	const items = shallowRef<readonly TItem[]>([]);
	const status = shallowRef<PagesStatus>('loading');
	/** The cursor of the next page to load, while there is one. */
	const next = shallowRef<PageQuery | undefined>({});
	let latest = 0;

	const settle = (attempt: number, page: Page<TItem>): void => {
		if (attempt === latest) {
			items.value = [...items.value, ...page.items];
			next.value = page.nextCursor === undefined ? undefined : { cursor: page.nextCursor };
			status.value = 'ready';
		}
	};

	const loadMore = async (): Promise<void> => {
		const query = next.value;
		if (query === undefined) {
			return;
		}
		latest += 1;
		const attempt = latest;
		status.value = 'loading';
		try {
			settle(attempt, await loadPage(query));
		} catch {
			if (attempt === latest) {
				status.value = 'error';
			}
		}
	};

	// From the first page: now, and whenever what the list belongs to changes.
	watch(
		dependsOn,
		() => {
			items.value = [];
			next.value = {};
			void loadMore();
		},
		{ immediate: true },
	);
	const setItems = (changed: readonly TItem[]): void => {
		items.value = changed;
	};
	return { items, status, hasMore: computed(() => next.value !== undefined), loadMore, setItems };
};

/** `page` with its items turned into what the list shows, by `mapItems`: its cursor is kept. */
export const mapPage = <TFrom, TTo>(
	page: Readonly<{ items: readonly TFrom[]; nextCursor?: string | undefined }>,
	mapItems: (items: readonly TFrom[]) => TTo[],
): Page<TTo> => ({ items: mapItems(page.items), nextCursor: page.nextCursor });
