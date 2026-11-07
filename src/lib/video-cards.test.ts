import { describe, expect, it } from 'vitest';

import { feedItem, video } from '@/api/testing/fixtures';
import { keyedByVideo, videoCards } from '@/lib/video-cards';

describe(videoCards, () => {
	it("gives a video's own record as a card shows it", () => {
		expect(videoCards([video()])).toMatchObject([
			{
				id: video().id,
				videoId: video().id,
				title: 'Night swim in the Atlantic',
				thumbnailUrl: video().thumbnailUrl,
				durationSeconds: 754,
			},
		]);
	});
});

describe(keyedByVideo, () => {
	it('keys each feed item by its video, keeping all it says', () => {
		expect(keyedByVideo([feedItem()])).toStrictEqual([{ id: feedItem().videoId, ...feedItem() }]);
	});
});
