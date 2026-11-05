import type {
	GetChannelResponse,
	ListCommentsResponse,
	SearchResponse,
	GetPlaybackResponse,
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

/** Everything a player needs to start: the stream's signed URLs, caption tracks, length and where the viewer left off. */
export type Playback = GetPlaybackResponse;

/** A comment, top-level or a reply, with its author's display fields when they could be fetched. */
export type Comment = ListCommentsResponse['items'][number];

/** One search result: a video, a channel or a playlist, by its `type`. */
export type SearchResult = SearchResponse['items'][number];
