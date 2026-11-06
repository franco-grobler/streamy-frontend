import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { mapPage, type Page, type PageQuery } from '@/composables/use-pages';
import { keyedByVideo, type VideoCardItem } from '@/lib/video-cards';

/** A page of the videos to watch after video `id`, keyed for a paged list. */
export const relatedVideos = async (api: StreamyApi, id: string, query: PageQuery): Promise<Page<VideoCardItem>> =>
	mapPage(await api.feed.getRelated(id, query), keyedByVideo);
