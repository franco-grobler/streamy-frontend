import { type Mock, vi } from 'vitest';
import type { Plugin } from 'vue';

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
