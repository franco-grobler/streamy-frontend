import type { FeedItem } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';

/** A video as a card shows it, keyed by the video, for a list of cards. */
export type VideoCardItem = FeedItem & { readonly id: string };

/** A video's record from any module: its id and title, and whatever else a card shows, under the same names. */
type VideoRecord = Pick<FeedItem, 'title'> & Partial<Omit<FeedItem, 'title' | 'videoId'>> & { readonly id: string };

/** A video as a card shows it. */
export const videoCard = ({ id, ...card }: DeepReadonly<VideoRecord>): VideoCardItem => ({ id, videoId: id, ...card });

/** `videos` as cards show them. */
export const videoCards = (videos: readonly DeepReadonly<VideoRecord>[]): VideoCardItem[] =>
	videos.map((video) => videoCard(video));

/** Feed items as cards show them, keyed by their video. */
export const keyedByVideo = (items: DeepReadonly<FeedItem[]>): VideoCardItem[] =>
	items.map((item) => ({ id: item.videoId, ...item }));
