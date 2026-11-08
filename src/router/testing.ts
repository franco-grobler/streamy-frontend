import { config, type VueWrapper } from '@vue/test-utils';
import { vi } from 'vitest';
import type { Plugin } from 'vue';
import {
	createMemoryHistory,
	type RouteLocationNormalizedLoadedGeneric,
	type Router,
	type RouteRecordRaw,
} from 'vue-router';

import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import { stubApi } from '@/api/testing/stub-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { createAppRouter, type SignedIn } from '@/router';
import { RouteName } from '@/router/routes';

/** The app's router over an in-memory history, for tests that render links or navigate; signed in as `session` says. */
export const memoryRouter = (session?: SignedIn): Router => createAppRouter(createMemoryHistory(), session);

/** Mounting options that install the app's router over an in-memory history, for a component that renders links. */
export const withRouter = (): { readonly global: { readonly plugins: Router[] } } => ({
	global: { plugins: [memoryRouter()] },
});

/** Mounting options that install the app's router and the API answering from `routes`, for a view's first render. */
export const withRouterAndApi = (routes: Routes = {}): { readonly global: { readonly plugins: Plugin[] } } => ({
	global: { plugins: [memoryRouter(), stubApi(routes).plugin] },
});

/** A page only someone signed in may see, at `/private`, for testing what requires signing in. */
const privateRoute: RouteRecordRaw = {
	path: '/private',
	name: 'private',
	// Any page will do: what is tested is whether the viewer may reach it.
	component: async () => import('@/views/NotFoundView.vue'),
	meta: { requiresSignIn: true },
};

/**
 * The app's router over an in-memory history, already at `path`, with `privateRoute` added; signed in as `session`
 * says.
 */
export const routerAt = async (path: string, session?: SignedIn): Promise<Router> => {
	const router = memoryRouter(session);
	router.addRoute(privateRoute);
	await router.push(path);
	return router;
};

/** A component mounted on the app's router, and the router, for tests that navigate. */
export interface Routed {
	readonly wrapper: VueWrapper;
	readonly router: Router;
}

/**
 * As mountWithApi, with the app's router installed too, for a component that renders links: `mounting` mounts it, and
 * the router is installed for that one mount.
 */
export const mountWithApiAndRouter = async (routes: Routes, mounting: () => VueWrapper): Promise<MountedWithApi> => {
	config.global.plugins.push(memoryRouter());
	try {
		return await mountWithApi(routes, mounting);
	} finally {
		config.global.plugins.pop();
	}
};

/**
 * The sign-in route, once `currentRoute` says the viewer has been sent there: it is loaded lazily, so the navigation
 * settles later than the click that started it.
 */
export const whenSignInAsked = async (
	currentRoute: () => RouteLocationNormalizedLoadedGeneric,
): Promise<RouteLocationNormalizedLoadedGeneric> =>
	vi.waitFor(() => {
		const route = currentRoute();
		if (route.name !== RouteName.SignIn) {
			throw new Error(`Still at ${route.fullPath}, not asked to sign in.`);
		}
		return route;
	});

/** A page that saves what it loaded, and the body of each request that saved it: the only requests with one. */
interface SavingPage {
	readonly wrapper: VueWrapper;
	readonly saves: () => Promise<readonly unknown[]>;
}

/** Mounts a page with the API answering its path with `loaded` in turn, then with `saving` in turn. */
export type MountSavingPage = (loaded: readonly Answer[], ...saving: readonly Answer[]) => Promise<SavingPage>;

/**
 * For a page that loads from one API `path` and saves back to it: mounts it with `mounting`, as mountWithApiAndRouter,
 * with the API answering any `others` paths the page loads from too.
 */
export const savingPage =
	(path: string, mounting: () => VueWrapper, others: Routes = {}): MountSavingPage =>
	async (loaded, ...saving) => {
		const { wrapper, sentBodies } = await mountWithApiAndRouter(
			{ ...others, [path]: [...loaded, ...saving] },
			mounting,
		);
		return { wrapper, saves: sentBodies };
	};
