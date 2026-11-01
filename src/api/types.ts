import type {
	GetChannelResponse,
	GetTrendingFeedResponse,
	GetVideoResponse,
	GetVideoStatsResponse,
} from '@/api/generated';

/** One video in a feed: what a card shows. Every feed (home, subscriptions, trending, related) returns this shape. */
export type FeedItem = GetTrendingFeedResponse['items'][number];

/** A video's own record: title, description, channel and state. Its counters are in VideoStats. */
export type Video = GetVideoResponse;

/** A video's views, likes and dislikes, and the caller's own rating. */
export type VideoStats = GetVideoStatsResponse;

/** A publishing identity: the channel a video belongs to. */
export type Channel = GetChannelResponse;
