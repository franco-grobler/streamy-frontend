import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory } from 'vue-router';

import { createAppRouter, documentTitle } from '@/router';
import { RouteName } from '@/router/routes';
import { routerAt } from '@/router/testing';
import { testSession } from '@/session/testing';

describe(documentTitle, () => {
	it('puts the page title before the app name', () => {
		expect(documentTitle('Home')).toBe('Home · Streamy');
	});

	it('is the app name alone for a route without a title', () => {
		expect(documentTitle()).toBe('Streamy');
	});
});

describe(createAppRouter, () => {
	it('resolves the root path to the home route', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/');
		expect(router.currentRoute.value.name).toBe(RouteName.Home);
	});

	it('resolves a watch path to the watch route, with the video as its id', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/watch/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6');
		expect(router.currentRoute.value.name).toBe(RouteName.Watch);
		expect(router.currentRoute.value.params).toStrictEqual({ id: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6' });
	});

	it('resolves a watch path whose id is not a UUID to the not-found route', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/watch/not-a-video');
		expect(router.currentRoute.value.name).toBe(RouteName.NotFound);
	});

	it('resolves a playlist path to the playlist route, with the playlist as its id', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/playlist/4d5e6f70-8192-4a3b-9c4d-5e6f708192a3');
		expect(router.currentRoute.value.name).toBe(RouteName.Playlist);
	});
});

describe('createAppRouter, for channels', () => {
	it("resolves a channel's handle to the channel route, with the handle as its parameter", async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/@coldwaterclub');
		expect(router.currentRoute.value.name).toBe(RouteName.Channel);
		expect(router.currentRoute.value.params).toStrictEqual({ handle: '@coldwaterclub' });
	});

	it('resolves a channel by its id to the route that looks it up', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/channel/0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e');
		expect(router.currentRoute.value.name).toBe(RouteName.ChannelById);
	});

	it.each([
		['with a handle too short', '/@ab'],
		['with a space in its handle', '/@cold%20water'],
		['with an id that is not a UUID', '/channel/cold-water-club'],
	])('resolves a channel address %s to the not-found route', async (_case, path) => {
		const router = createAppRouter(createMemoryHistory());
		await router.push(path);
		expect(router.currentRoute.value.name).toBe(RouteName.NotFound);
	});
});

describe('createAppRouter, for other paths', () => {
	it('resolves an unknown path to the not-found route', async () => {
		const router = createAppRouter(createMemoryHistory());
		await router.push('/no/such/page');
		expect(router.currentRoute.value.name).toBe(RouteName.NotFound);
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

/** The props the watch route gives its view at `path`. */
const watchProps = async (path: string): Promise<unknown> => {
	const router = createAppRouter(createMemoryHistory());
	await router.push(path);
	const [record] = router.currentRoute.value.matched;
	const props = record?.props['default'];
	return typeof props === 'function' ? props(router.currentRoute.value) : props;
};

describe('watch route', () => {
	it.each([
		['a playlist', '?list=4d5e6f70-8192-4a3b-9c4d-5e6f708192a3', '4d5e6f70-8192-4a3b-9c4d-5e6f708192a3'],
		['no playlist', '', undefined],
		['a list that is not a playlist id', '?list=junk', undefined],
	])('gives the watch page the video and %s', async (_case, search, list) => {
		await expect(watchProps(`/watch/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6${search}`)).resolves.toStrictEqual({
			id: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6',
			list,
		});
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
		const { session } = await testSession(true);
		const router = await routerAt(path, session);

		expect(router.currentRoute.value.fullPath).toBe(destination);
	});

	it('shows the form to someone signed out', async () => {
		const { session } = await testSession();
		const router = await routerAt('/sign-in?next=%2Fprivate', session);

		expect(router.currentRoute.value.name).toBe(RouteName.SignIn);
	});
});
