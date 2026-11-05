import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import type { FeedItem } from '@/api/types';
import type { Page, PageQuery } from '@/composables/use-pages';
import type { DeepReadonly } from '@/lib/deep-readonly';
import type { VideoResult } from '@/lib/search-results';

/** Feed items keyed by their video, as a paged list keys what it shows. */
export const keyedByVideo = (items: DeepReadonly<FeedItem[]>): VideoResult[] =>
	items.map((item) => ({ id: item.videoId, ...item }));

/** A page of the videos to watch after video `id`, keyed for a paged list. */
export const relatedVideos = async (api: StreamyApi, id: string, query: PageQuery): Promise<Page<VideoResult>> => {
	const related = await api.feed.getRelated(id, query);
	return { items: keyedByVideo(related.items), nextCursor: related.nextCursor };
};
