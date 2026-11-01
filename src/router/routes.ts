import type { RouteRecordRaw } from 'vue-router';

/** Route names, so navigation never depends on a path string. */
export const RouteName = {
	Home: 'home',
	NotFound: 'not-found',
} as const;

export const routes: readonly RouteRecordRaw[] = [
	{
		path: '/',
		name: RouteName.Home,
		component: async () => import('@/views/HomeView.vue'),
		meta: { title: 'Home' },
	},
	{
		path: '/:pathMatch(.*)*',
		name: RouteName.NotFound,
		component: async () => import('@/views/NotFoundView.vue'),
		meta: { title: 'Page not found' },
	},
];
