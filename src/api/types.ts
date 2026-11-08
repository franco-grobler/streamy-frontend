import type {
	GetChannelResponse,
	ListCategoriesResponse,
	GetNotificationPreferencesResponse,
	GetOwnProfileResponse,
	GetPreferencesResponse,
	ListCommentsResponse,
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

/** A video's own record: title, description, channel and state. Its counters are in VideoStats. */
export type Video = GetVideoResponse;

/** The figures a report gives for a period: views, watch time, engagement, subscribers. */
export type ReportTotals = NonNullable<GetChannelOverviewResponse['totals']>;

/** A video's views, likes and dislikes, and the caller's own rating. */
export type VideoStats = GetVideoStatsResponse;

/** A publishing identity: the channel a video belongs to. */
export type Channel = GetChannelResponse;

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
 * One entry in the signed-in viewer's notification inbox: what happened, and what it is about. Its kind is one the spec
 * lists, or `other` for one it doesn't list yet (see InboxApi).
 */
export type InboxEntry = Omit<ListedEntry, 'kind'> & { readonly kind: ListedEntry['kind'] | 'other' };

/** Where a video's views came from over a period, as the API reports it. */
type ListedTraffic = GetVideoTrafficSourcesResponse;

/**
 * A video's traffic sources, as TrafficApi reads them: each source is one the spec lists, or another string for one it
 * doesn't list yet.
 */
export type TrafficReport = Omit<ListedTraffic, 'items'> & {
	readonly items: readonly (Omit<ItemOf<ListedTraffic>, 'source'> & { readonly source: string })[];
};

/** A page of the inbox, as InboxApi reads it. */
export interface InboxPage {
	readonly items: readonly InboxEntry[];
	readonly nextCursor?: string;
}

/** The signed-in viewer's own profile: how they appear, and where they are. */
export type OwnProfile = GetOwnProfileResponse;

/** How the signed-in viewer likes to watch: language, region, restricted mode, autoplay, quality and speed. */
export type ViewerPreferences = GetPreferencesResponse;

/** How far a video's encoding has got: queued, under way with its progress, done, or failed and why. */
export type TranscodeJob = GetVideoTranscodeStatusResponse;
