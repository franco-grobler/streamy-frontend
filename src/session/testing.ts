import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { type Mock, type MockInstance, vi } from 'vitest';
import type { Plugin } from 'vue';
import type { Router } from 'vue-router';

import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Routes } from '@/api/testing/stub-fetch';
import App from '@/App.vue';
import { routerAt } from '@/router/testing';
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

interface SessionPage extends TestSession {
	readonly router: Router;
	/** The router and the session, to install where a page is mounted. */
	readonly plugins: readonly [Router, Plugin];
}

/** A test session, signed in or not, and the app's router at `path`, for mounting what depends on who is signed in. */
export const sessionAt = async (path: string, signedIn: boolean): Promise<SessionPage> => {
	const { session, createToken } = await testSession(signedIn);
	const router = await routerAt(path, session);
	return { session, createToken, router, plugins: [router, createSessionPlugin(session)] };
};

/** A signed-out test session and the app's router at `path`, for mounting a page that signs in or out. */
export const signedOutAt = async (path: string): Promise<SessionPage> => sessionAt(path, false);

/** The whole app, mounted for a test, with the requests it sent and its router. */
export interface Visit extends MountedWithApi {
	readonly router: Router;
}

/**
 * The whole app at `path`, for someone signed in or not, with the API answering from `routes`, once its requests have
 * settled.
 */
export const visitAs = async (signedIn: boolean, path: string, routes: Routes = {}): Promise<Visit> => {
	const { router, plugins } = await sessionAt(path, signedIn);
	const mounted = await mountWithApi(routes, () => mount(App, { global: { plugins: [...plugins] } }));
	await flushPromises();
	return { ...mounted, router };
};

/** A form page mounted for a test: where it sent the viewer once done, and what it sent the API. */
export interface FormPage {
	readonly wrapper: VueWrapper;
	readonly replace: MockInstance<Router['replace']>;
	/** The JSON body of each request the page sent. */
	readonly sentBodies: () => Promise<readonly unknown[]>;
}

/** What a form says went wrong as a whole, above its fields; a page's failure notice is failureHeading's. */
export const formProblem = (wrapper: VueWrapper): string => wrapper.get('[role="alert"]').text();
