import type { FeedItem } from '@/api/types';

/** A feed item the spec allows, with every field filled; tests override what they are about. */
export const feedItem = (overrides: Partial<FeedItem> = {}): FeedItem => ({
	videoId: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6',
	title: 'Night swim in the Atlantic',
	channelId: '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e',
	channelTitle: 'Cold Water Club',
	channelAvatarUrl: 'https://cdn.streamy.test/avatars/cold-water-club.webp',
	thumbnailUrl: 'https://cdn.streamy.test/thumbnails/night-swim.webp',
	durationSeconds: 754,
	publishedAt: '2026-10-27T18:00:00Z',
	views: 12_400,
	...overrides,
});
