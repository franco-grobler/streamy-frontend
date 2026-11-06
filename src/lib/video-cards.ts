import type { FeedItem, SearchResult } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';

/** A video as a card shows it, keyed by the video, for a list of cards. */
export type VideoCardItem = FeedItem & { readonly id: string };

/** A video's record from any module: its id and title, and whatever else a card shows, under the same names. */
type VideoRecord = Pick<FeedItem, 'title'> & Partial<Omit<FeedItem, 'title' | 'videoId'>> & { readonly id: string };

/** `videos` as cards show them. */
export const videoCards = (videos: readonly DeepReadonly<VideoRecord>[]): VideoCardItem[] => {
	const cards: VideoCardItem[] = [];
	for (const { id, ...card } of videos) {
		cards.push({ id, videoId: id, ...card });
	}
	return cards;
};

/** The videos among search `results`, as cards show them; results of any other type are left out. */
export const videoResults = (results: DeepReadonly<SearchResult[]>): VideoCardItem[] => {
	const videos: DeepReadonly<VideoRecord>[] = [];
	for (const { video } of results) {
		if (video !== undefined) {
			videos.push(video);
		}
	}
	return videoCards(videos);
};

/** Feed items as cards show them, keyed by their video. */
export const keyedByVideo = (items: DeepReadonly<FeedItem[]>): VideoCardItem[] =>
	items.map((item) => ({ id: item.videoId, ...item }));
