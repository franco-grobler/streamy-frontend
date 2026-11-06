import { describe, expect, it } from 'vitest';

import { feedItem, video } from '@/api/testing/fixtures';
import type { SearchResult } from '@/api/types';
import { keyedByVideo, videoCards, videoResults } from '@/lib/video-cards';

const VIDEO: SearchResult = {
	type: 'video',
	score: 0.92,
	video: {
		id: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6',
		title: 'Night swim in the Atlantic',
		channelTitle: 'Cold Water Club',
		durationSeconds: 754,
		views: 12_400,
	},
};

const CHANNEL: SearchResult = {
	type: 'channel',
	channel: { id: '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e', title: 'Cold Water Club' },
};

describe(videoResults, () => {
	it('gives each video as a card shows it, keyed by the video', () => {
		expect(videoResults([VIDEO])).toStrictEqual([
			{
				id: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6',
				videoId: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6',
				title: 'Night swim in the Atlantic',
				channelTitle: 'Cold Water Club',
				durationSeconds: 754,
				views: 12_400,
			},
		]);
	});

	it('leaves out results that are not videos', () => {
		expect(videoResults([CHANNEL, VIDEO])).toMatchObject([{ title: 'Night swim in the Atlantic' }]);
	});
});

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
