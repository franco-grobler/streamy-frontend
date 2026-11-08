import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, type Mock, vi } from 'vitest';

import { dependency, lateOutcomes } from '@/composables/testing';
import { type Page, type PageQuery, type Pages, usePages } from '@/composables/use-pages';

type LoadPage = (query: PageQuery) => Promise<Page<string>>;

const FIRST: Page<string> = { items: ['a', 'b'], nextCursor: 'after-b' };
const LAST: Page<string> = { items: ['c'] };

/** A loader that answers with `pages` in turn. */
const answering = (...pages: readonly Page<string>[]): Mock<LoadPage> => {
	const loadPage = vi.fn<LoadPage>();
	for (const page of pages) {
		loadPage.mockResolvedValueOnce(page);
	}
	return loadPage;
};

/** The pages of a list that belongs to one video, once the first page has settled. */
const started = async (loadPage: LoadPage): Promise<Pages<string>> => {
	const pages = usePages(loadPage, () => 'video');
	await flushPromises();
	return pages;
};

describe(usePages, () => {
	it('loads the first page at once, and says more follow', async () => {
		const loadPage = vi.fn<LoadPage>().mockResolvedValue(FIRST);
		const { items, status, hasMore } = usePages(loadPage, () => 'video');
		expect(status.value).toBe('loading');
		await flushPromises();

		expect(loadPage).toHaveBeenCalledWith({});
		expect(items.value).toStrictEqual(['a', 'b']);
		expect(status.value).toBe('ready');
		expect(hasMore.value).toBe(true);
	});

	it('adds the next page after the ones loaded, until the last', async () => {
		const loadPage = answering(FIRST, LAST);
		const { items, hasMore, loadMore } = await started(loadPage);
		await loadMore();

		expect(loadPage).toHaveBeenLastCalledWith({ cursor: 'after-b' });
		expect(items.value).toStrictEqual(['a', 'b', 'c']);
		expect(hasMore.value).toBe(false);
	});

	it('asks for nothing more after the last page', async () => {
		const loadPage = vi.fn<LoadPage>().mockResolvedValue(LAST);
		const { loadMore } = await started(loadPage);
		await loadMore();
		expect(loadPage).toHaveBeenCalledOnce();
	});

	it('loads the page that failed again, keeping the pages before it', async () => {
		const loadPage = vi
			.fn<LoadPage>()
			.mockResolvedValueOnce(FIRST)
			.mockRejectedValueOnce(new TypeError('Failed to fetch'))
			.mockResolvedValueOnce(LAST);
		const { items, status, loadMore } = await started(loadPage);
		await loadMore();
		expect(status.value).toBe('error');

		await loadMore();
		// The failed request and its retry both asked for the page after the first.
		expect(loadPage.mock.calls.slice(1)).toStrictEqual([[{ cursor: 'after-b' }], [{ cursor: 'after-b' }]]);
		expect(items.value).toStrictEqual(['a', 'b', 'c']);
	});
});

describe('usePages, edited', () => {
	it('replaces the items loaded, and goes on from the same next page', async () => {
		const pages = await started(answering(FIRST, LAST));
		pages.setItems(['b', 'a']);
		await pages.loadMore();
		expect(pages.items.value).toStrictEqual(['b', 'a', 'c']);
	});
});

describe('usePages, when what the list belongs to changes', () => {
	it('starts again from the first page when what it depends on changes', async () => {
		const video = dependency();
		const loadPage = answering(FIRST, LAST);
		const { items, hasMore } = usePages(loadPage, video.read);
		await video.change();

		expect(loadPage).toHaveBeenLastCalledWith({});
		expect(items.value).toStrictEqual(['c']);
		expect(hasMore.value).toBe(false);
	});

	it.each(lateOutcomes(FIRST))(
		"keeps the latest list when the previous one's %s arrives after it",
		async (_outcome, settle) => {
			const video = dependency();
			const late = Promise.withResolvers<Page<string>>();
			const loadPage = vi.fn<LoadPage>().mockReturnValueOnce(late.promise).mockResolvedValueOnce(LAST);
			const { items, status } = usePages(loadPage, video.read);
			await video.change();
			settle(late);
			await flushPromises();

			expect(items.value).toStrictEqual(['c']);
			expect(status.value).toBe('ready');
		},
	);
});
