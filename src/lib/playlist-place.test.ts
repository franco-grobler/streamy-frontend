import { describe, expect, it } from 'vitest';

import { playlistItem, playlistVideoId } from '@/api/testing/fixtures';
import { placeIn } from '@/lib/playlist-place';

/** A playlist of `count` videos, the ones at `gone` (from 1) unavailable. */
const items = (count: number, ...gone: readonly number[]): ReturnType<typeof playlistItem>[] =>
	Array.from({ length: count }, (_unused, index) => ({
		...playlistItem(index + 1, playlistVideoId(index + 1)),
		unavailable: gone.includes(index + 1),
	}));

describe(placeIn, () => {
	it('places a video between the ones either side of it', () => {
		expect(placeIn(items(3), playlistVideoId(2))).toMatchObject({
			index: 1,
			previous: { videoId: playlistVideoId(1) },
			next: { videoId: playlistVideoId(3) },
		});
	});

	it('has nothing before the first video, or after the last', () => {
		expect(placeIn(items(2), playlistVideoId(1))).toMatchObject({ index: 0, previous: undefined });
		expect(placeIn(items(2), playlistVideoId(2))).toMatchObject({ index: 1, next: undefined });
	});

	it('passes over unavailable videos to the nearest playable ones', () => {
		expect(placeIn(items(5, 2, 4), playlistVideoId(3))).toMatchObject({
			previous: { videoId: playlistVideoId(1) },
			next: { videoId: playlistVideoId(5) },
		});
	});

	it('is nowhere for a video not in the playlist', () => {
		expect(placeIn(items(2), playlistVideoId(9))).toBeUndefined();
	});
});
