import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { useApi } from '@/api/plugin';
import { type Page, type PageQuery, type Pages, usePages } from '@/composables/use-pages';

/**
 * Pages of what one thing has, such as a video's comments or a channel's playlists, loaded with the app's API: the list
 * starts again when `ownerId` reads another.
 */
export const useApiPages = <TItem>(
	ownerId: () => string,
	loadPage: (api: StreamyApi, id: string, query: PageQuery) => Promise<Page<TItem>>,
): Pages<TItem> => {
	const api = useApi();
	return usePages(async (query) => loadPage(api, ownerId(), query), ownerId);
};
