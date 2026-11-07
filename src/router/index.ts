import { watch } from 'vue';
import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router';

import { localPath } from '@/router/local-path';
import { RouteName, routes } from '@/router/routes';
import type { Session } from '@/session/session';

const APP_NAME = 'Streamy';

/** The document title for a route: its own title, then the app's name. */
export const documentTitle = (title?: string): string => (title === undefined ? APP_NAME : `${title} · ${APP_NAME}`);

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
