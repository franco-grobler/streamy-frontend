import type {
	GetChannelResponse,
	ListCategoriesResponse,
	ListCommentsResponse,
	SearchResponse,
	GetPlaybackResponse,
	GetPlaylistResponse,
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

/** A playlist's own record: title, description, owner and how many videos it holds. */
export type Playlist = GetPlaylistResponse['playlist'];

/** A page of a playlist's items, in order. */
export type PlaylistPage = GetPlaylistResponse['items'];

/** A video's place in a playlist; `unavailable` once the video has been deleted or made private. */
export type PlaylistItem = PlaylistPage['items'][number];

/** A category on the platform's fixed list. */
export type Category = ListCategoriesResponse['items'][number];
