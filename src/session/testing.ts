import { config, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { type Mock, type MockInstance, vi } from 'vitest';
import type { Plugin } from 'vue';
import type { RouteLocationNormalizedLoadedGeneric, Router } from 'vue-router';

import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Routes } from '@/api/testing/stub-fetch';
import App from '@/App.vue';
import { routerAt, whenSignInAsked } from '@/router/testing';
import { createSessionPlugin } from '@/session/plugin';
import { Session, type TokenCalls } from '@/session/session';

const PAIR = { access: 'access-test', refresh: 'refresh-test' };

/** Credentials a test signs in with. */
export const TEST_CREDENTIALS = { username: 'ada', password: 'correct horse battery' } as const;

/** A test session, and the fake call it signs in with. */
export interface TestSession {
	readonly session: Session;
	readonly createToken: Mock<TokenCalls['createToken']>;
}

/**
 * A session for component tests, over fake token calls that grant any credentials and a store in memory. `signedIn`
 * starts it signed in.
 */
export const testSession = async (signedIn = false): Promise<TestSession> => {
	const createToken = vi.fn<TokenCalls['createToken']>().mockResolvedValue(PAIR);
	const kept = new Map<'refresh', string>();
	const keep = (token: string): void => {
		kept.set('refresh', token);
	};
	const session = new Session(
		{ createToken, refreshToken: vi.fn<TokenCalls['refreshToken']>().mockResolvedValue(PAIR) },
		{
			read: (): string | undefined => kept.get('refresh'),
			keep,
			replace: keep,
			clear: (): void => {
				kept.clear();
			},
		},
	);
	await session.ready;
	if (signedIn) {
		await session.signIn(TEST_CREDENTIALS.username, TEST_CREDENTIALS.password, false);
	}
	return { session, createToken };
};

/** The session plugin over a signed-out test session, for mounting what shows the account controls. */
export const signedOutPlugin = async (): Promise<Plugin> => {
	const { session } = await testSession();
	return createSessionPlugin(session);
};

/** A test session, the app's router, and both to install where a page is mounted. */
export interface SessionPage extends TestSession {
	readonly router: Router;
	/** The router and the session, to install where a page is mounted. */
	readonly plugins: readonly [Router, Plugin];
	/** The sign-in route, once the viewer has been sent there: it is loaded lazily, so the navigation settles later. */
	readonly whenSignInAsked: () => Promise<RouteLocationNormalizedLoadedGeneric>;
}

/** A test session, signed in or not, and the app's router at `path`, for mounting what depends on who is signed in. */
export const sessionAt = async (path: string, signedIn: boolean): Promise<SessionPage> => {
	const { session, createToken } = await testSession(signedIn);
	const router = await routerAt(path, session);
	return {
		session,
		createToken,
		router,
		plugins: [router, createSessionPlugin(session)],
		whenSignInAsked: async () => whenSignInAsked(() => router.currentRoute.value),
	};
};

/** A signed-out test session and the app's router at `path`, for mounting a page that signs in or out. */
export const signedOutAt = async (path: string): Promise<SessionPage> => sessionAt(path, false);

/** Where a component is mounted with a session: the page's path, and whether the viewer is signed in (yes by default). */
export interface SessionPlace {
	readonly path: string;
	readonly signedIn?: boolean;
}

/**
 * A component mounted with a session: the session, the router, what it sent the API, and where it asked a viewer to
 * sign in.
 */
export type MountedWithSession = MountedWithApi & Pick<SessionPage, 'router' | 'session' | 'whenSignInAsked'>;

/**
 * As mountWithApi, with the app's router at `path` and a test session installed for that one mount: `mounting` mounts
 * the component. For what only a signed-in viewer can use, and what it does for one who is not.
 */
export const mountWithSession = async (
	routes: Routes,
	{ path, signedIn = true }: SessionPlace,
	mounting: () => VueWrapper,
): Promise<MountedWithSession> => {
	const page = await sessionAt(path, signedIn);
	config.global.plugins.push(...page.plugins);
	try {
		return {
			...(await mountWithApi(routes, mounting)),
			router: page.router,
			session: page.session,
			whenSignInAsked: page.whenSignInAsked,
		};
	} finally {
		config.global.plugins.splice(-page.plugins.length);
	}
};

/** The whole app, mounted for a test, with the requests it sent, its router and its session. */
export interface Visit extends MountedWithApi {
	readonly router: Router;
	readonly session: Session;
}

/**
 * The whole app at `path`, for someone signed in or not, with the API answering from `routes`, once its requests have
 * settled.
 */
export const visitAs = async (signedIn: boolean, path: string, routes: Routes = {}): Promise<Visit> => {
	const { router, session, plugins } = await sessionAt(path, signedIn);
	const mounted = await mountWithApi(routes, () => mount(App, { global: { plugins: [...plugins] } }));
	await flushPromises();
	return { ...mounted, router, session };
};

/** A form page mounted for a test: where it sent the viewer once done, and what it sent the API. */
export interface FormPage {
	readonly wrapper: VueWrapper;
	readonly replace: MockInstance<Router['replace']>;
	/** The JSON body of each request the page sent. */
	readonly sentBodies: () => Promise<readonly unknown[]>;
}

/** What a form says went wrong as a whole, above its fields; a page's failure notice is failureHeading's. */
export const formProblem = (wrapper: Pick<VueWrapper, 'get'>): string => wrapper.get('[role="alert"]').text();
