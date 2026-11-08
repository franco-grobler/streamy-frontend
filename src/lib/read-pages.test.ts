import { describe, expect, it, vi } from 'vitest';

import type { Page, PageQuery } from '@/composables/use-pages';
import { MAX_PAGE_SIZE, MAX_PAGES, readAll, readPages } from '@/lib/read-pages';

type LoadPage = (query: PageQuery) => Promise<Page<string>>;

/** A loader answering with `pages` in turn, each page's cursor the index of the next. */
const pagesOf = (...pages: readonly (readonly string[])[]): ReturnType<typeof vi.fn<LoadPage>> => {
	const loadPage = vi.fn<LoadPage>();
	for (const [index, items] of pages.entries()) {
		loadPage.mockResolvedValueOnce({ items, nextCursor: index + 1 < pages.length ? String(index + 1) : undefined });
	}
	return loadPage;
};

describe(readPages, () => {
	it('reads every page from the first, following the cursors', async () => {
		const loadPage = pagesOf(['a', 'b'], ['c'], ['d']);
		await expect(readPages(loadPage, 10)).resolves.toStrictEqual(['a', 'b', 'c', 'd']);
		expect(loadPage.mock.calls).toStrictEqual([[{}], [{ cursor: '1' }], [{ cursor: '2' }]]);
	});

	it('starts from the cursor it is given', async () => {
		const loadPage = pagesOf(['b'], ['c']);
		await expect(readPages(loadPage, 10, 'after-a')).resolves.toStrictEqual(['b', 'c']);
		expect(loadPage).toHaveBeenNthCalledWith(1, { cursor: 'after-a' });
	});

	it('stops after the most pages it may read', async () => {
		const loadPage = pagesOf(['a'], ['b'], ['c']);
		await expect(readPages(loadPage, 2)).resolves.toStrictEqual(['a', 'b']);
		expect(loadPage).toHaveBeenCalledTimes(2);
	});
});

describe(readAll, () => {
	it('asks for the most items a request may', async () => {
		const loadPage = pagesOf(['a'], ['b']);
		await expect(readAll(loadPage)).resolves.toStrictEqual(['a', 'b']);
		expect(loadPage.mock.calls).toStrictEqual([[{ limit: MAX_PAGE_SIZE }], [{ cursor: '1', limit: MAX_PAGE_SIZE }]]);
	});

	it('reads no more than its most pages', async () => {
		const loadPage = pagesOf(...Array.from({ length: MAX_PAGES + 1 }, (_unused, index) => [String(index)]));
		await expect(readAll(loadPage)).resolves.toHaveLength(MAX_PAGES);
		expect(loadPage).toHaveBeenCalledTimes(MAX_PAGES);
	});
});
