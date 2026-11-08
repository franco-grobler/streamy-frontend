import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, type RouteLocationNormalizedLoaded, type Router } from 'vue-router';

import { createAppRouter, documentTitle, keepsPage } from '@/router';
import { RouteName } from '@/router/routes';
import { routerAt } from '@/router/testing';
import { sessionAt, testSession } from '@/session/testing';

/** Where the app's router takes `path`: matched, without loading the page, which these tests are not about. */
const resolved = (path: string): ReturnType<Router['resolve']> => createAppRouter(createMemoryHistory()).resolve(path);

describe(documentTitle, () => {
	it('puts the page title before the app name', () => {
		expect(documentTitle('Home')).toBe('Home · Streamy');
	});

	it('is the app name alone for a route without a title', () => {
		expect(documentTitle()).toBe('Streamy');
	});
});

describe(createAppRouter, () => {
	it('resolves the root path to the home route', () => {
		const route = resolved('/');
		expect(route.name).toBe(RouteName.Home);
	});

	it('resolves a watch path to the watch route, with the video as its id', () => {
		const route = resolved('/watch/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6');
		expect(route.name).toBe(RouteName.Watch);
		expect(route.params).toStrictEqual({ id: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6' });
	});

	it('resolves a watch path whose id is not a UUID to the not-found route', () => {
		const route = resolved('/watch/not-a-video');
		expect(route.name).toBe(RouteName.NotFound);
	});

	it('opens the playlist page at a playlist path, with the playlist as its id', async () => {
		// Navigated, not only resolved: no other test opens the playlist page through its route.
		const router = createAppRouter(createMemoryHistory());
		await router.push('/playlist/4d5e6f70-8192-4a3b-9c4d-5e6f708192a3');
		expect(router.currentRoute.value.name).toBe(RouteName.Playlist);
	});
});

describe('createAppRouter, for channels', () => {
	it("resolves a channel's handle to the channel route, with the handle as its parameter", () => {
		const route = resolved('/@coldwaterclub');
		expect(route.name).toBe(RouteName.Channel);
		expect(route.params).toStrictEqual({ handle: '@coldwaterclub' });
	});

	it('resolves a channel by its id to the route that looks it up', () => {
		const route = resolved('/channel/0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e');
		expect(route.name).toBe(RouteName.ChannelById);
	});

	it.each([
		['with a handle too short', '/@ab'],
		['with a space in its handle', '/@cold%20water'],
		['with an id that is not a UUID', '/channel/cold-water-club'],
	])('resolves a channel address %s to the not-found route', (_case, path) => {
		const route = resolved(path);
		expect(route.name).toBe(RouteName.NotFound);
	});
});

describe('createAppRouter, for other paths', () => {
	it('resolves an unknown path to the not-found route', () => {
		const route = resolved('/no/such/page');
		expect(route.name).toBe(RouteName.NotFound);
	});

	it('titles the document after the route it navigated to', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/no/such/page');
		expect(document.title).toBe('Page not found · Streamy');
	});

	it('uses the browser history by default', () => {
		const router = createAppRouter();
		expect(router.options.history.base).toBe('');
	});
});

/** The props the route at `path` gives its view: resolved, not navigated, so a route needing sign-in needs none. */
const routeProps = (path: string): unknown => {
	const { name, ...route } = resolved(path);
	const [record] = route.matched;
	const props = record?.props['default'];
	// A route's props() takes the location it was navigated to, whose name, unlike a resolved one's, is never null.
	return typeof props === 'function' && name !== null ? props({ ...route, name }) : props;
};

describe('watch route', () => {
	it.each([
		['a playlist', '?list=4d5e6f70-8192-4a3b-9c4d-5e6f708192a3', '4d5e6f70-8192-4a3b-9c4d-5e6f708192a3'],
		['no playlist', '', undefined],
		['a list that is not a playlist id', '?list=junk', undefined],
	])('gives the watch page the video and %s', (_case, search, list) => {
		expect(routeProps(`/watch/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6${search}`)).toStrictEqual({
			id: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6',
			list,
		});
	});
});

describe('analytics route', () => {
	it.each([
		['the period in the address', '?days=7', 7],
		['the last four weeks without one', '', 28],
		['the last four weeks for a period it does not offer', '?days=12', 28],
	])('gives the analytics page %s', (_case, search, days) => {
		expect(routeProps(`/studio/analytics${search}`)).toStrictEqual({ days });
	});

	it("gives a video's analytics page the video and its period", () => {
		expect(routeProps('/studio/videos/9a0b1c2d-3e4f-4a5b-8c6d-000000000009/analytics?days=90')).toStrictEqual({
			id: '9a0b1c2d-3e4f-4a5b-8c6d-000000000009',
			days: 90,
		});
	});
});

/** Where someone signed in ends up on opening `path`. */
const signedInAt = async (path: string): Promise<RouteLocationNormalizedLoaded> => {
	const { router } = await sessionAt(path, true);
	return router.currentRoute.value;
};

describe('the pages for someone signed in', () => {
	it.each([
		['/settings/notifications', RouteName.NotificationSettings],
		['/settings/account', RouteName.AccountSettings],
		['/studio/upload', RouteName.StudioUpload],
		['/studio/channel', RouteName.StudioChannel],
		['/studio/analytics', RouteName.StudioAnalytics],
		['/studio/videos/9a0b1c2d-3e4f-4a5b-8c6d-000000000009/analytics', RouteName.StudioVideoAnalytics],
	])('are at %s, for someone signed in', async (path, name) => {
		await expect(signedInAt(path)).resolves.toHaveProperty('name', name);
	});
});

describe('studio upload route', () => {
	it.each([
		['a video to carry on', '?resume=9a0b1c2d-3e4f-4a5b-8c6d-000000000009', '9a0b1c2d-3e4f-4a5b-8c6d-000000000009'],
		['nothing to carry on', '', undefined],
		['something that is not a video id', '?resume=junk', undefined],
	])('gives the upload page %s', (_case, search, resume) => {
		expect(routeProps(`/studio/upload${search}`)).toStrictEqual({ resume });
	});
});

describe('studio video route', () => {
	it('opens the edit page for a video id, and nothing else', async () => {
		const { session } = await testSession(true);
		const router = await routerAt('/studio/videos/9a0b1c2d-3e4f-4a5b-8c6d-000000000009', session);
		expect(router.currentRoute.value.params).toStrictEqual({ id: '9a0b1c2d-3e4f-4a5b-8c6d-000000000009' });

		await router.push('/studio/videos/junk');
		expect(router.currentRoute.value.name).toBe(RouteName.NotFound);
	});
});

/** Where a page that needs an account, `/private?tab=videos`, sends someone signed out. */
const SIGN_IN_TO_COME_BACK = '/sign-in?next=/private?tab=videos';

describe('a route that requires signing in', () => {
	it('sends someone signed out to sign in, to come back afterwards', async () => {
		const { session } = await testSession();
		const router = await routerAt('/private?tab=videos', session);

		expect(router.currentRoute.value.fullPath).toBe(SIGN_IN_TO_COME_BACK);
	});

	it('lets someone signed in through', async () => {
		const { session } = await testSession(true);
		const router = await routerAt('/private', session);

		expect(router.currentRoute.value.name).toBe('private');
	});

	it('sends everyone to sign in when the router has no session', async () => {
		const router = await routerAt('/private');

		expect(router.currentRoute.value.name).toBe(RouteName.SignIn);
	});

	it.each([
		['is left for signing in again, to come back to it', '/private?tab=videos', SIGN_IN_TO_COME_BACK],
		['is the only kind of page left', '/search?q=rye', '/search?q=rye'],
	])('when the session ends there, however it ends: %s', async (_case, path, after) => {
		const { session } = await testSession(true);
		const router = await routerAt(path, session);
		session.signOut();
		await flushPromises();

		expect(router.currentRoute.value.fullPath).toBe(after);
	});
});

describe('the pages for signing in and making an account, for someone already signed in', () => {
	it.each([
		['where signing in would have taken them', '/sign-in?next=%2Fsearch%3Fq%3Drye', '/search?q=rye'],
		['the home page, without anywhere to go', '/sign-in', '/'],
		['where making an account would have taken them', '/create-account?next=%2Fsearch%3Fq%3Drye', '/search?q=rye'],
	])('send them on: to %s', async (_case, path, destination) => {
		await expect(signedInAt(path)).resolves.toHaveProperty('fullPath', destination);
	});

	it('shows the form to someone signed out', async () => {
		const { session } = await testSession();
		const router = await routerAt('/sign-in?next=%2Fprivate', session);

		expect(router.currentRoute.value.name).toBe(RouteName.SignIn);
	});
});

/** Whether going from `from` to `to` keeps the page, as the router has them once both views are loaded. */
const keeps = async (from: string, to: string): Promise<boolean> => {
	const router = await routerAt(from);
	let kept = false;
	router.afterEach((next, previous) => {
		kept = keepsPage(next, previous);
	});
	await router.push(to);
	return kept;
};

describe(keepsPage, () => {
	it.each([
		{
			going: 'to another query on the same route',
			from: '/search?q=rye',
			to: '/search?q=rye&type=channel',
			kept: true,
		},
		{
			going: 'to another tab of the same channel',
			from: '/@coldwaterclub',
			to: '/@coldwaterclub/playlists',
			kept: true,
		},
		{
			going: 'to the same view for another video',
			from: '/watch/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6',
			to: '/watch/7a2d3b0f-4c5e-4d6f-9a71-829304b5c6d7',
			kept: false,
		},
		{ going: 'to another page', from: '/', to: '/search?q=rye', kept: false },
	] as const)('says whether going $going keeps the page', async ({ from, to, kept }) => {
		await expect(keeps(from, to)).resolves.toBe(kept);
	});
});
