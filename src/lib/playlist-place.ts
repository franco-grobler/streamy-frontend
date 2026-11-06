import type { PlaylistItem } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';

type Item = DeepReadonly<PlaylistItem>;

/** Where a video is in a playlist, and the videos either side of it that can be played. */
export interface PlaylistPlace {
	/** The video's index among all the playlist's items, from 0. */
	readonly index: number;
	readonly previous?: Item | undefined;
	readonly next?: Item | undefined;
}

/** The first of `candidates` that can be played: an unavailable one is passed over. */
const firstPlayable = (candidates: readonly Item[]): Item | undefined => candidates.find((item) => !item.unavailable);

/**
 * Where `videoId` is in `items`, or `undefined` when it is not there. A video in the playlist twice is placed at its
 * first appearance.
 */
export const placeIn = (items: readonly Item[], videoId: string): PlaylistPlace | undefined => {
	const index = items.findIndex((item) => item.videoId === videoId);
	if (index === -1) {
		return undefined;
	}
	return {
		index,
		previous: firstPlayable(items.slice(0, index).toReversed()),
		next: firstPlayable(items.slice(index + 1)),
	};
};
