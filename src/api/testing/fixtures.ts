import { HTTP_OK, notFoundProblem } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import type {
	Channel,
	ChannelSummary,
	Comment,
	FeedItem,
	HistoryItem,
	InboxEntry,
	OwnProfile,
	Playback,
	Playlist,
	PlaylistItem,
	Video,
	VideoStats,
	ViewerPreferences,
} from '@/api/types';

const VIDEO_ID = '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6';
const CHANNEL_ID = '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e';
const CREATED_AT = '2026-10-20T09:00:00Z';

/** A feed item the spec allows, with every field filled; tests override what they are about. */
export const feedItem = (overrides: Partial<FeedItem> = {}): FeedItem => ({
	videoId: VIDEO_ID,
	title: 'Night swim in the Atlantic',
	channelId: CHANNEL_ID,
	channelTitle: 'Cold Water Club',
	channelAvatarUrl: 'https://cdn.streamy.test/avatars/cold-water-club.webp',
	thumbnailUrl: 'https://cdn.streamy.test/thumbnails/night-swim.webp',
	durationSeconds: 754,
	publishedAt: '2026-10-27T18:00:00Z',
	views: 12_400,
	...overrides,
});

/** The same video's own record, published, under `id` when a test needs a second video. */
export const video = (id = VIDEO_ID): Video => ({
	id,
	createdAt: CREATED_AT,
	updatedAt: CREATED_AT,
	channelId: CHANNEL_ID,
	title: 'Night swim in the Atlantic',
	description: 'Twelve minutes in eleven-degree water.\nFilmed at Clifton, after dark.',
	status: 'published',
	visibility: 'public',
	ageRestricted: false,
	durationSeconds: 754,
	thumbnailUrl: 'https://cdn.streamy.test/thumbnails/night-swim.webp',
	publishedAt: '2026-10-27T18:00:00Z',
});

/** The same video's counters, for an anonymous caller. */
export const videoStats = (overrides: Partial<VideoStats> = {}): VideoStats => ({
	videoId: VIDEO_ID,
	views: 12_400,
	likes: 1250,
	dislikes: 18,
	...overrides,
});

/** The channel that published it. */
export const channel = (): Channel => ({
	id: CHANNEL_ID,
	createdAt: CREATED_AT,
	updatedAt: CREATED_AT,
	handle: '@coldwaterclub',
	title: 'Cold Water Club',
	avatarUrl: 'https://cdn.streamy.test/avatars/cold-water-club.webp',
});

/** The API answering the signed-in viewer who asks for their own channel with `answers`: by default, the fixture one. */
export const ownChannel = (...answers: readonly Answer[]): Routes => ({
	'/users/me/channel': answers.length > 0 ? answers : [[HTTP_OK, channel()]],
});

/** The API's answer to a viewer who asks for their own channel, and has none. */
export const NO_CHANNEL = notFoundProblem('you have no channel');

/** The same channel as a list naming it describes it: each subscription to it carries this. */
export const listedChannel = (): ChannelSummary => {
	const { id: _id, createdAt: _created, updatedAt: _updated, ...described } = channel();
	return described;
};

/** The fixture video as the viewer's watch history describes it: a feed item's fields, less its views, with a handle. */
export const watchedVideo = (): NonNullable<HistoryItem['video']> => {
	const { videoId: _video, views: _views, ...described } = feedItem();
	return { ...described, channelHandle: channel().handle };
};

/** How to play the video under `id`: its stream, and captions in two languages, one of them generated. */
export const playback = (id = VIDEO_ID): Playback => ({
	videoId: id,
	durationSeconds: 754,
	renditions: [{ profile: '1080p', width: 1920, height: 1080 }],
	captions: [
		{ language: 'en', url: `https://cdn.streamy.test/captions/${id}/en.vtt` },
		{
			language: 'pt-BR',
			label: 'Português (Brasil)',
			automatic: true,
			url: `https://cdn.streamy.test/captions/${id}/pt-BR.vtt`,
		},
	],
	hlsManifestUrl: `https://cdn.streamy.test/hls/${id}/master.m3u8`,
	dashManifestUrl: `https://cdn.streamy.test/dash/${id}/manifest.mpd`,
});

/** A published top-level comment on the video, with its author; `id` and `text` tell several apart. */
export const comment = (
	id = '3c0aa0e1-7d2b-4c19-9e8f-0a1b2c3d4e5f',
	text = 'The light on the water at 4:10 is unreal.',
): Comment => ({
	id,
	createdAt: '2026-10-28T09:30:00Z',
	updatedAt: '2026-10-28T09:30:00Z',
	videoId: VIDEO_ID,
	authorChannelId: '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b',
	text,
	state: 'published',
	likes: 42,
	dislikes: 1,
	replyCount: 3,
	author: {
		handle: '@harbourlights',
		title: 'Harbour Lights',
		avatarUrl: 'https://cdn.streamy.test/avatars/harbour-lights.webp',
	},
});

const PLAYLIST_ID = '4d5e6f70-8192-4a3b-9c4d-5e6f708192a3';

/** A public playlist of the Cold Water Club's, holding `itemCount` videos. */
export const playlist = (itemCount = 3): Playlist => ({
	id: PLAYLIST_ID,
	createdAt: CREATED_AT,
	updatedAt: CREATED_AT,
	title: 'Winter swims',
	description: 'Every cold-water swim this season.\nOldest first.',
	channelId: CHANNEL_ID,
	kind: 'user',
	visibility: 'public',
	itemCount,
});

/** The item at `index` (from 1) in the fixture playlist, holding the video `videoId`. */
export const playlistItem = (index: number, videoId: string): PlaylistItem => ({
	id: `5e6f7081-92a3-4b4c-8d5e-6f708192a3b${String(index)}`,
	createdAt: CREATED_AT,
	updatedAt: CREATED_AT,
	videoId,
	position: String(index),
	unavailable: false,
});

/** The id of the video at `index` (from 1) in the fixture playlist. */
export const playlistVideoId = (index: number): string => `6f1c2a9e-3b4d-4c5e-8f60-71829300000${String(index)}`;

/** The first `count` items of the fixture playlist, in order, each holding its own video. */
export const playlistItems = (count: number): PlaylistItem[] =>
	Array.from({ length: count }, (_unused, index) => playlistItem(index + 1, playlistVideoId(index + 1)));

/**
 * The answer for the fixture playlist with a first page of `count` items, followed by more when `nextCursor` is given;
 * `overrides` changes the playlist itself. A viewer's own lists (liked, watch later) answer in the same shape.
 */
export const playlistAnswer = (
	count: number,
	nextCursor?: string,
	overrides: Readonly<Record<string, unknown>> = {},
): Answer => [
	HTTP_OK,
	{ playlist: { ...playlist(count), ...overrides }, items: { items: playlistItems(count), nextCursor } },
];

/** Every video of the fixture playlist, from the first to `count`, answered, each titled "Swim n". */
export const playlistVideoRoutes = (count: number): Routes =>
	Object.fromEntries(
		Array.from({ length: count }, (_unused, index) => {
			const id = playlistVideoId(index + 1);
			return [`/videos/${id}`, [[HTTP_OK, { ...video(id), title: `Swim ${String(index + 1)}` }]]];
		}),
	);

/** The inbox entry at `index` (from 1): a new video from the Cold Water Club, unread, the newest first. */
export const inboxEntry = (index: number): InboxEntry => ({
	id: `0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3${String(index)}`,
	kind: 'video-published',
	read: false,
	createdAt: CREATED_AT,
	videoId: VIDEO_ID,
	channelId: CHANNEL_ID,
	title: 'Night swim in the Atlantic',
	body: 'Cold Water Club published a new video.',
	thumbnailUrl: 'https://cdn.streamy.test/thumbnails/night-swim.webp',
});

/** The signed-in viewer's profile, Ada Swims's, without the parts a test is not about. */
export const ownProfile = (overrides: Partial<OwnProfile> = {}): OwnProfile => ({
	id: '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b',
	createdAt: CREATED_AT,
	updatedAt: CREATED_AT,
	displayName: 'Ada Swims',
	...overrides,
});

/** The signed-in viewer's preferences, with every one set. */
export const viewerPreferences = (): ViewerPreferences => ({
	language: 'en-GB',
	region: 'ZA',
	restrictedMode: false,
	autoplay: true,
	defaultQuality: '720p',
	defaultPlaybackRate: 1.5,
});

/** The fixture channel's video number `index`, as its creator sees it in the studio, in `status`. */
export const studioVideo = (
	index: number,
	status: Video['status'],
	visibility: Video['visibility'] = 'public',
): Video => {
	const { publishedAt, ...record } = video(`7a8b9c0d-1e2f-4a3b-8c4d-00000000000${String(index)}`);
	return {
		...record,
		title: `Video ${String(index)}`,
		status,
		visibility,
		...(status === 'published' ? { publishedAt } : {}),
	};
};
