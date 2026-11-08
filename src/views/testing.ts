import { mount } from '@vue/test-utils';

import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Routes } from '@/api/testing/stub-fetch';
import { WATCH_PAGE_PARTS } from '@/components/testing';
import { type Routed, routerAt } from '@/router/testing';
import WatchView from '@/views/WatchView.vue';

/** The watch page mounted, and the router it is on. */
export interface Watching extends MountedWithApi, Routed {}

/**
 * The watch page for video `id`, watched within playlist `list` when given, with its parts stood in for and the API
 * answering from `routes`, once its requests have settled. The router is already at the page, so its first navigation
 * does not retitle the document behind the page's back.
 */
export const watchPage = async (routes: Routes, id: string, list?: string): Promise<Watching> => {
	const router = await routerAt(list === undefined ? `/watch/${id}` : `/watch/${id}?list=${list}`);
	const mounted = await mountWithApi(routes, () =>
		mount(WatchView, { props: { id, list }, global: { plugins: [router], stubs: WATCH_PAGE_PARTS } }),
	);
	return { ...mounted, router };
};
