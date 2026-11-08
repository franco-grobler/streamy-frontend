import type { Page, PageQuery } from '@/composables/use-pages';

/** The most items one request may ask for: the API's ceiling. */
export const MAX_PAGE_SIZE = 100;

/** Loads one page of a cursor-paged list. */
type LoadPage<TItem> = (query: PageQuery) => Promise<Page<TItem>>;

/** What readSomePages read, and whether that was the whole list. */
interface PagesRead<TItem> {
	readonly items: readonly TItem[];
	/** False when pages were left unread: an item not among `items` may still be in the list. */
	readonly complete: boolean;
}

/**
 * A cursor-paged list read a page at a time, from its first page or from `cursor` when given, as far as `pagesLeft`
 * pages, so a vast list cannot hold a page up; past them, the rest goes unread, and the result says so.
 */
export const readSomePages = async <TItem>(
	loadPage: LoadPage<TItem>,
	pagesLeft: number,
	cursor?: string,
): Promise<PagesRead<TItem>> => {
	if (pagesLeft === 0) {
		return { items: [], complete: false };
	}
	const page = await loadPage(cursor === undefined ? {} : { cursor });
	if (page.nextCursor === undefined) {
		return { items: page.items, complete: true };
	}
	const rest = await readSomePages(loadPage, pagesLeft - 1, page.nextCursor);
	return { items: [...page.items, ...rest.items], complete: rest.complete };
};

/** A cursor-paged list read as readSomePages reads it, as far as `pagesLeft` pages: its items alone. */
export const readPages = async <TItem>(
	loadPage: LoadPage<TItem>,
	pagesLeft: number,
	cursor?: string,
): Promise<readonly TItem[]> => {
	const { items } = await readSomePages(loadPage, pagesLeft, cursor);
	return items;
};

/** The most pages `readAll` reads: past them, the rest of a list goes unread. */
export const MAX_PAGES = 10;

/** A cursor-paged list read whole, as `readPages` reads it: the most items a request may ask for, up to `MAX_PAGES`. */
export const readAll = async <TItem>(
	loadPage: (query: PageQuery & { readonly limit: number }) => Promise<Page<TItem>>,
): Promise<readonly TItem[]> => readPages(async (query) => loadPage({ ...query, limit: MAX_PAGE_SIZE }), MAX_PAGES);
