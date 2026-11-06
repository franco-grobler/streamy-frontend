import type { VueWrapper } from '@vue/test-utils';
import { createMemoryHistory, type Router } from 'vue-router';

import { createAppRouter } from '@/router';

/** The app's router over an in-memory history, for tests that render links or navigate. */
export const memoryRouter = (): Router => createAppRouter(createMemoryHistory());

/** Mounting options that install the app's router over an in-memory history, for a component that renders links. */
export const withRouter = (): { readonly global: { readonly plugins: Router[] } } => ({
	global: { plugins: [memoryRouter()] },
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
