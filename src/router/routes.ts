import type { RouteRecordRaw } from 'vue-router';

import { periodDaysOf } from '@/lib/analytics-period';
import { isSearchType } from '@/lib/search-items';
import { localPath } from '@/router/local-path';

/** Route names, so navigation never depends on a path string. */
export const RouteName = {
	Home: 'home',
	Watch: 'watch',
	Search: 'search',
	Playlist: 'playlist',
	Channel: 'channel',
	ChannelPlaylists: 'channel-playlists',
	ChannelById: 'channel-by-id',
	SignIn: 'sign-in',
	CreateAccount: 'create-account',
	CreateChannel: 'create-channel',
	Subscriptions: 'subscriptions',
	History: 'history',
	Liked: 'liked',
	WatchLater: 'watch-later',
	YourPlaylists: 'your-playlists',
	NotificationSettings: 'notification-settings',
	AccountSettings: 'account-settings',
	Studio: 'studio',
	StudioUpload: 'studio-upload',
	StudioVideo: 'studio-video',
	StudioChannel: 'studio-channel',
	StudioAnalytics: 'studio-analytics',
	StudioVideoAnalytics: 'studio-video-analytics',
	NotFound: 'not-found',
} as const;

/** A UUID, as the API identifies videos and playlists: anything else in their URLs is a page that does not exist. */
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const IS_UUID = new RegExp(`^${UUID}$`, 'iu');

/** A channel's handle, as the API allows them: anything else after a `/@` is a page that does not exist. */
const HANDLE = '@[A-Za-z0-9._-]{3,30}';

export const routes: readonly RouteRecordRaw[] = [
	{
		path: '/',
		name: RouteName.Home,
		component: async () => import('@/views/HomeView.vue'),
		/*
		 * A signed-in viewer's feed is their own unless ?feed=trending asks for what is trending. Trending can be narrowed
		 * to one category by its slug, so it can be shared: trimmed and lower-cased, as a hand-typed or mangled link may
		 * have it. A category means trending; anything but one non-empty string is none.
		 */
		props: (route) => {
			const { category, feed } = route.query;
			const slug = typeof category === 'string' ? category.trim().toLowerCase() : '';
			const narrowed = slug === '' ? undefined : slug;
			return { feed: feed === 'trending' || narrowed !== undefined ? 'trending' : 'for-you', category: narrowed };
		},
		meta: { title: 'Home' },
	},
	{
		path: `/watch/:id(${UUID})`,
		name: RouteName.Watch,
		component: async () => import('@/views/WatchView.vue'),
		// A video watched within a playlist carries it as ?list=; anything but one UUID there is no playlist.
		props: (route) => {
			const { list } = route.query;
			return { id: route.params['id'], list: typeof list === 'string' && IS_UUID.test(list) ? list : undefined };
		},
		meta: { title: 'Watch' },
	},
	{
		path: `/playlist/:id(${UUID})`,
		name: RouteName.Playlist,
		component: async () => import('@/views/PlaylistView.vue'),
		props: true,
		meta: { title: 'Playlist' },
	},
	{
		path: '/search',
		name: RouteName.Search,
		component: async () => import('@/views/SearchView.vue'),
		// The search is in the query, so a results page can be bookmarked and shared; anything but one string is none.
		props: (route) => {
			const { q, type } = route.query;
			return { q: typeof q === 'string' ? q.trim() : '', type: isSearchType(type) ? type : undefined };
		},
		meta: { title: 'Search' },
	},
	{
		path: `/:handle(${HANDLE})`,
		name: RouteName.Channel,
		component: async () => import('@/views/ChannelView.vue'),
		props: true,
		meta: { title: 'Channel' },
	},
	{
		// The same page, on its playlists rather than its videos: a route, so a channel's playlists can be linked to.
		path: `/:handle(${HANDLE})/playlists`,
		name: RouteName.ChannelPlaylists,
		component: async () => import('@/views/ChannelView.vue'),
		props: (route) => ({ handle: route.params['handle'], tab: 'playlists' }),
		meta: { title: 'Channel' },
	},
	{
		// Cards know a video's channel by its id only: this looks the channel up, and moves on to its handle's page.
		path: `/channel/:id(${UUID})`,
		name: RouteName.ChannelById,
		component: async () => import('@/views/ChannelByIdView.vue'),
		props: true,
		meta: { title: 'Channel' },
	},
	{
		path: '/sign-in',
		name: RouteName.SignIn,
		component: async () => import('@/views/SignInView.vue'),
		props: (route) => ({ next: localPath(route.query['next']) }),
		meta: { title: 'Sign in', signedOutOnly: true },
	},
	{
		path: '/create-account',
		name: RouteName.CreateAccount,
		component: async () => import('@/views/CreateAccountView.vue'),
		props: (route) => ({ next: localPath(route.query['next']) }),
		meta: { title: 'Create an account', signedOutOnly: true },
	},
	{
		path: '/channel/new',
		name: RouteName.CreateChannel,
		component: async () => import('@/views/CreateChannelView.vue'),
		props: (route) => ({ next: localPath(route.query['next']) }),
		meta: { title: 'Create your channel', requiresSignIn: true },
	},
	{
		path: '/subscriptions',
		name: RouteName.Subscriptions,
		component: async () => import('@/views/SubscriptionsView.vue'),
		meta: { title: 'Subscriptions', requiresSignIn: true },
	},
	{
		path: '/history',
		name: RouteName.History,
		component: async () => import('@/views/HistoryView.vue'),
		meta: { title: 'History', requiresSignIn: true },
	},
	{
		path: '/liked',
		name: RouteName.Liked,
		component: async () => import('@/views/SavedVideosView.vue'),
		props: { list: 'liked' },
		meta: { title: 'Liked videos', requiresSignIn: true },
	},
	{
		path: '/watch-later',
		name: RouteName.WatchLater,
		component: async () => import('@/views/SavedVideosView.vue'),
		props: { list: 'watch-later' },
		meta: { title: 'Watch later', requiresSignIn: true },
	},
	{
		path: '/playlists',
		name: RouteName.YourPlaylists,
		component: async () => import('@/views/YourPlaylistsView.vue'),
		meta: { title: 'Your playlists', requiresSignIn: true },
	},
	{
		path: '/settings/notifications',
		name: RouteName.NotificationSettings,
		component: async () => import('@/views/NotificationSettingsView.vue'),
		meta: { title: 'Notification settings', requiresSignIn: true },
	},
	{
		path: '/settings/account',
		name: RouteName.AccountSettings,
		component: async () => import('@/views/AccountSettingsView.vue'),
		meta: { title: 'Account settings', requiresSignIn: true },
	},
	{
		path: '/studio',
		name: RouteName.Studio,
		component: async () => import('@/views/StudioView.vue'),
		meta: { title: 'Studio', requiresSignIn: true },
	},
	{
		path: '/studio/upload',
		name: RouteName.StudioUpload,
		component: async () => import('@/views/StudioUploadView.vue'),
		// An upload carried on after a reload names its video as ?resume=; anything but one UUID there is a new upload.
		props: (route) => {
			const { resume } = route.query;
			return { resume: typeof resume === 'string' && IS_UUID.test(resume) ? resume : undefined };
		},
		meta: { title: 'Upload a video', requiresSignIn: true },
	},
	{
		path: `/studio/videos/:id(${UUID})`,
		name: RouteName.StudioVideo,
		component: async () => import('@/views/StudioVideoView.vue'),
		props: true,
		meta: { title: 'Edit video', requiresSignIn: true },
	},
	{
		path: '/studio/channel',
		name: RouteName.StudioChannel,
		component: async () => import('@/views/StudioChannelView.vue'),
		meta: { title: 'Channel settings', requiresSignIn: true },
	},
	{
		path: '/studio/analytics',
		name: RouteName.StudioAnalytics,
		component: async () => import('@/views/StudioAnalyticsView.vue'),
		// The period is in the address, like a search's filter, so a report can be shared as it is shown.
		props: (route) => ({ days: periodDaysOf(route.query['days']) }),
		meta: { title: 'Analytics', requiresSignIn: true },
	},
	{
		path: `/studio/videos/:id(${UUID})/analytics`,
		name: RouteName.StudioVideoAnalytics,
		component: async () => import('@/views/StudioVideoAnalyticsView.vue'),
		props: (route) => ({ id: route.params['id'], days: periodDaysOf(route.query['days']) }),
		meta: { title: 'Video analytics', requiresSignIn: true },
	},
	{
		path: '/:pathMatch(.*)*',
		name: RouteName.NotFound,
		component: async () => import('@/views/NotFoundView.vue'),
		meta: { title: 'Page not found' },
	},
];
