import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { useApi } from '@/api/plugin';
import { type Page, type PageQuery, type Pages, usePages } from '@/composables/use-pages';

/**
 * Pages of something a video has, such as its comments or the videos related to it, loaded with the app's API: the list
 * starts again when `videoId` reads another video.
 */
export const useVideoPages = <TItem>(
	videoId: () => string,
	loadPage: (api: StreamyApi, id: string, query: PageQuery) => Promise<Page<TItem>>,
): Pages<TItem> => {
	const api = useApi();
	return usePages(async (query) => loadPage(api, videoId(), query), videoId);
};
