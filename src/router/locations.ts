import type { RouteLocationRaw } from 'vue-router';

import { RouteName } from '@/router/routes';

/** Where a video is watched: within a playlist, given its id, which the watch page then plays through. */
export const watchLocation = (videoId: string, playlistId?: string): RouteLocationRaw => ({
	name: RouteName.Watch,
	params: { id: videoId },
	query: playlistId === undefined ? {} : { list: playlistId },
});

/** The sign-in page, coming back to `next` (a path within the app) once signed in. */
export const signInLocation = (next: string): RouteLocationRaw => ({ name: RouteName.SignIn, query: { next } });
