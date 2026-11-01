import type { RouteRecordRaw } from 'vue-router';

/** Route names, so navigation never depends on a path string. */
export const RouteName = {
	Home: 'home',
	Watch: 'watch',
	NotFound: 'not-found',
} as const;

/** A UUID, as the API identifies videos: anything else in a watch URL is a page that does not exist. */
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

export const routes: readonly RouteRecordRaw[] = [
	{
		path: '/',
		name: RouteName.Home,
		component: async () => import('@/views/HomeView.vue'),
		meta: { title: 'Home' },
	},
	{
		path: `/watch/:id(${UUID})`,
		name: RouteName.Watch,
		component: async () => import('@/views/WatchView.vue'),
		props: true,
		meta: { title: 'Watch' },
	},
	{
		path: '/:pathMatch(.*)*',
		name: RouteName.NotFound,
		component: async () => import('@/views/NotFoundView.vue'),
		meta: { title: 'Page not found' },
	},
];
