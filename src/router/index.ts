import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router';

import { routes } from '@/router/routes';

const APP_NAME = 'Streamy';

/** The document title for a route: its own title, then the app's name. */
export const documentTitle = (title?: string): string => (title === undefined ? APP_NAME : `${title} · ${APP_NAME}`);

/** Builds the app's router. Tests pass a memory history; the app uses the browser's. */
export const createAppRouter = (history: RouterHistory = createWebHistory(import.meta.env.BASE_URL)): Router => {
	const router = createRouter({ history, routes });
	router.afterEach((to) => {
		document.title = documentTitle(to.meta.title);
	});
	return router;
};
