import type { VueWrapper } from '@vue/test-utils';
import type { Plugin } from 'vue';
import { createMemoryHistory, type Router } from 'vue-router';

import { stubApi } from '@/api/testing/stub-api';
import type { Routes } from '@/api/testing/stub-fetch';
import { createAppRouter } from '@/router';

/** The app's router over an in-memory history, for tests that render links or navigate. */
export const memoryRouter = (): Router => createAppRouter(createMemoryHistory());

/** Mounting options that install the app's router over an in-memory history, for a component that renders links. */
export const withRouter = (): { readonly global: { readonly plugins: Router[] } } => ({
	global: { plugins: [memoryRouter()] },
});

/** Mounting options that install the app's router and the API answering from `routes`, for a view's first render. */
export const withRouterAndApi = (routes: Routes = {}): { readonly global: { readonly plugins: Plugin[] } } => ({
	global: { plugins: [memoryRouter(), stubApi(routes).plugin] },
});

/** The app's router over an in-memory history, already at `path`. */
export const routerAt = async (path: string): Promise<Router> => {
	const router = memoryRouter();
	await router.push(path);
	return router;
};

/** A component mounted on the app's router, and the router, for tests that navigate. */
export interface Routed {
	readonly wrapper: VueWrapper;
	readonly router: Router;
}
