import type {
	GetChannelResponse,
	ListCategoriesResponse,
	GetNotificationPreferencesResponse,
	GetOwnProfileResponse,
	GetPreferencesResponse,
	ListCommentsResponse,
	ListHistoryResponse,
	ListSubscriptionsResponse,
	ListNotificationsResponse,
	SearchResponse,
	GetPlaybackResponse,
	GetPlaylistResponse,
	GetTrendingFeedResponse,
	GetVideoResponse,
	GetVideoStatsResponse,
	GetVideoTranscodeStatusResponse,
	ListCaptionsResponse,
	GetChannelOverviewResponse,
	GetVideoTrafficSourcesResponse,
} from '@/api/generated';

/** One item of a page the API returns: a feed's video, a list's comment, an inbox's notification. */
type ItemOf<TPage extends { readonly items: readonly unknown[] }> = TPage['items'][number];

/** One video in a feed: what a card shows. Every feed (home, subscriptions, trending, related) returns this shape. */
export type FeedItem = ItemOf<GetTrendingFeedResponse>;

/**
 * One video in the signed-in viewer's watch history: when they watched it, and the video, unless it can no longer be
 * watched (`unavailable`) or could not be described just then (neither field).
 */
export type HistoryItem = ItemOf<ListHistoryResponse>;

/** A video's own record: title, description, channel and state. Its counters are in VideoStats. */
export type Video = GetVideoResponse;

/** The figures a report gives for a period: views, watch time, engagement, subscribers. */
export type ReportTotals = NonNullable<GetChannelOverviewResponse['totals']>;

/** A video's views, likes and dislikes, and the caller's own rating. */
export type VideoStats = GetVideoStatsResponse;

/** A publishing identity: the channel a video belongs to. */
export type Channel = GetChannelResponse;

/**
 * A channel as a list naming it describes it: what a row needs to show the channel and link to it. Each subscription
 * carries one, unless the channels could not be described just then.
 */
export type ChannelSummary = NonNullable<ItemOf<ListSubscriptionsResponse>['channel']>;

/** Everything a player needs to start: the stream's signed URLs, caption tracks, length and where the viewer left off. */
export type Playback = GetPlaybackResponse;

/** One of a video's caption tracks: its language, its label, and whether it was made automatically. */
export type CaptionTrack = ItemOf<ListCaptionsResponse>;

/** A comment, top-level or a reply, with its author's display fields when they could be fetched. */
export type Comment = ItemOf<ListCommentsResponse>;

/** One search result: a video, a channel or a playlist, by its `type`. */
export type SearchResult = ItemOf<SearchResponse>;

/** A playlist's own record: title, description, owner and how many videos it holds. */
export type Playlist = GetPlaylistResponse['playlist'];

/** A page of a playlist's items, in order. */
export type PlaylistPage = GetPlaylistResponse['items'];

/** A video's place in a playlist; `unavailable` once the video has been deleted or made private. */
export type PlaylistItem = ItemOf<PlaylistPage>;

/** A category on the platform's fixed list. */
export type Category = ItemOf<ListCategoriesResponse>;

/** How the signed-in viewer is notified: by default, of what, where, and when not to be. */
export type NotificationPreferences = GetNotificationPreferencesResponse;

type ListedEntry = ItemOf<ListNotificationsResponse>;

/**
 * One entry in the signed-in viewer's notification inbox: what happened, and what it is about. Its kind is one of an
 * open set: the spec lists today's kinds, and a newer one arrives as it is.
 */
export type InboxEntry = ListedEntry;

/**
 * Where a video's views came from over a period, as the API reports it. Its sources are an open set: the spec lists
 * today's, and a newer one arrives as it is.
 */
export type TrafficReport = GetVideoTrafficSourcesResponse;

/** The signed-in viewer's own profile: how they appear, and where they are. */
export type OwnProfile = GetOwnProfileResponse;

/** How the signed-in viewer likes to watch: language, region, restricted mode, autoplay, quality and speed. */
export type ViewerPreferences = GetPreferencesResponse;

/** How far a video's encoding has got: queued, under way with its progress, done, or failed and why. */
export type TranscodeJob = GetVideoTranscodeStatusResponse;
