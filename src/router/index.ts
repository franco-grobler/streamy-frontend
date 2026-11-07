import { watch } from 'vue';
import {
	createRouter,
	createWebHistory,
	type RouteLocationNormalizedGeneric,
	type Router,
	type RouterHistory,
} from 'vue-router';

import { localPath } from '@/router/local-path';
import { RouteName, routes } from '@/router/routes';
import type { Session } from '@/session/session';

const APP_NAME = 'Streamy';

/** The document title for a route: its own title, then the app's name. */
export const documentTitle = (title?: string): string => (title === undefined ? APP_NAME : `${title} · ${APP_NAME}`);

/** The view a route shows: its last matched record's component, once loaded. */
const viewOf = (route: RouteLocationNormalizedGeneric): unknown => route.matched.at(-1)?.components?.['default'];

/** A route's parameters, in a form two routes can be compared by: in the order its path names them. */
const paramsOf = (route: RouteLocationNormalizedGeneric): string =>
	Object.entries(route.params)
		.map((entry: readonly [string, unknown]) => `${entry[0]}=${String(entry[1])}`)
		.join('&');

/**
 * Whether going from `from` to `to` keeps the page: the same view, with the same parameters, in another of its states,
 * such as another tab of a channel or another query (a category, a kind of result). The view stays, and so should
 * focus.
 */
export const keepsPage = (to: RouteLocationNormalizedGeneric, from: RouteLocationNormalizedGeneric): boolean =>
	viewOf(to) !== undefined && viewOf(to) === viewOf(from) && paramsOf(to) === paramsOf(from);

/** What the router asks of the session: whether someone is signed in, once a kept session has been restored. */
export type SignedIn = Pick<Session, 'ready' | 'signedIn'>;

const isSignedIn = async (session?: SignedIn): Promise<boolean> => {
	if (session === undefined) {
		return false;
	}
	await session.ready;
	return session.signedIn.value;
};

/**
 * Builds the app's router. Tests pass a memory history; the app uses the browser's. Without a `session`, nobody is
 * signed in, and a route that requires it sends the viewer to sign in.
 */
export const createAppRouter = (
	history: RouterHistory = createWebHistory(import.meta.env.BASE_URL),
	session?: SignedIn,
): Router => {
	const router = createRouter({ history, routes });
	router.beforeEach(async (to) => {
		if (to.meta.requiresSignIn === true) {
			return (await isSignedIn(session)) || { name: RouteName.SignIn, query: { next: to.fullPath } };
		}
		// Someone already signed in has no use for signing in or making an account: on to where that would have led.
		if (to.meta.signedOutOnly === true && (await isSignedIn(session))) {
			return localPath(to.query['next']) ?? { name: RouteName.Home };
		}
		return true;
	});
	router.afterEach((to) => {
		document.title = documentTitle(to.meta.title);
	});
	if (session !== undefined) {
		/*
		 * A session ends on its own (a refresh the API refuses) as well as by signing out, and either way a page that
		 * needs one is left for signing in again, to come back to it afterwards. This is the one place that rule lives.
		 */
		watch(session.signedIn, (signedIn) => {
			const { meta, fullPath } = router.currentRoute.value;
			if (!signedIn && meta.requiresSignIn === true) {
				void router.replace({ name: RouteName.SignIn, query: { next: fullPath } });
			}
		});
	}
	return router;
};
