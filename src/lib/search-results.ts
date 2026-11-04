import type { FeedItem, SearchResult } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';

/** A video found by a search, as a card shows it, keyed by the video. */
export type VideoResult = FeedItem & { readonly id: string };

/** The videos among `results`, as cards show them; results of any other type are left out. */
export const videoResults = (results: DeepReadonly<SearchResult[]>): VideoResult[] => {
	const videos: VideoResult[] = [];
	for (const { video } of results) {
		if (video !== undefined) {
			const { id, ...card } = video;
			videos.push({ id, videoId: id, ...card });
		}
	}
	return videos;
};
