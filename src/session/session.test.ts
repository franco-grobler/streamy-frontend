import { describe, expect, it, type Mock, vi } from 'vitest';

import { ApiError } from '@/api/api-error';
import { HTTP_OK, HTTP_UNAUTHORIZED } from '@/api/testing/http';
import { Session, type TokenCalls } from '@/session/session';
import { TEST_CREDENTIALS } from '@/session/testing';
import type { TokenStore } from '@/session/token-store';

const SIGNED_IN = { access: 'access-1', refresh: 'refresh-1' };
const RENEWED = { access: 'access-2', refresh: 'refresh-2' };
const PROFILE_URL = 'https://api.streamy.test/users/me';
const REFUSED = new ApiError(HTTP_UNAUTHORIZED, { title: 'Unauthorized', status: HTTP_UNAUTHORIZED });

interface Setup {
	readonly session: Session;
	readonly createToken: Mock<TokenCalls['createToken']>;
	readonly refreshToken: Mock<TokenCalls['refreshToken']>;
	readonly send: Mock<(request: Request) => Promise<Response>>;
	/** The refresh token the store holds, and whether it is remembered. */
	readonly kept: () => readonly [token: string | undefined, remembered: boolean];
	/** The Authorization header of each request sent, or `none`. */
	readonly sentTokens: () => readonly string[];
}

/** A store that holds one token in memory, saying whether it is remembered. */
const memoryStore = (
	kept?: string,
): { readonly store: TokenStore; readonly kept: () => readonly [string | undefined, boolean] } => {
	let token = kept;
	let remembered = false;
	return {
		store: {
			read: () => token,
			keep: (next, remember) => {
				token = next;
				remembered = remember;
			},
			replace: (next) => {
				token = next;
			},
			clear: () => {
				token = undefined;
			},
		},
		kept: () => [token, remembered],
	};
};

/**
 * A session over fake token calls and a store holding `kept`, sending requests through a fake fetch. `restoring` is how
 * the exchange of the kept token fails, if it does.
 */
const setUp = (kept?: string, restoring?: Readonly<Error>): Setup => {
	const memory = memoryStore(kept);
	const createToken = vi.fn<TokenCalls['createToken']>().mockResolvedValue(SIGNED_IN);
	const refreshToken = vi.fn<TokenCalls['refreshToken']>().mockResolvedValue(RENEWED);
	if (restoring !== undefined) {
		refreshToken.mockRejectedValueOnce(restoring);
	}
	const send = vi.fn<(request: Request) => Promise<Response>>();
	return {
		session: new Session({ createToken, refreshToken }, memory.store, send),
		createToken,
		refreshToken,
		send,
		kept: memory.kept,
		sentTokens: () => {
			const tokens: string[] = [];
			for (const [request] of send.mock.calls) {
				tokens.push(request.headers.get('Authorization') ?? 'none');
			}
			return tokens;
		},
	};
};

const answer = (status: number): Response => new Response(undefined, { status });

/** A request carrying `access`, as the API client sends one. */
const withToken = (access: string): Request =>
	new Request(PROFILE_URL, { headers: { Authorization: `Bearer ${access}` } });

describe(Session, () => {
	it('is signed out, once ready, with no session kept', async () => {
		const { session, refreshToken } = setUp();
		await session.ready;
		expect(session.signedIn.value).toBe(false);
		expect(refreshToken).not.toHaveBeenCalled();
	});

	it('restores a kept session by exchanging its refresh token', async () => {
		const { session, refreshToken, kept } = setUp('refresh-0');
		expect(session.signedIn.value).toBe(true);
		await session.ready;

		expect(refreshToken).toHaveBeenCalledWith({ refresh: 'refresh-0' });
		expect(session.accessToken()).toBe('access-2');
		expect(kept()[0]).toBe('refresh-2');
	});

	it('ends a kept session the API no longer accepts', async () => {
		const { session, kept } = setUp('refresh-0', REFUSED);
		await session.ready;

		expect(session.signedIn.value).toBe(false);
		expect(kept()[0]).toBeUndefined();
	});

	it('keeps a kept session it could not restore for another reason, such as being offline', async () => {
		const { session, kept } = setUp('refresh-0', new TypeError('Failed to fetch'));
		await session.ready;

		expect(session.signedIn.value).toBe(true);
		expect(kept()[0]).toBe('refresh-0');
	});
});

describe('session sign-in and sign-out', () => {
	it('signs in, keeping the session as asked', async () => {
		const { session, createToken, kept } = setUp();
		await session.signIn('ada', 'correct horse battery', true);

		expect(createToken).toHaveBeenCalledWith(TEST_CREDENTIALS);
		expect(session.signedIn.value).toBe(true);
		expect(session.accessToken()).toBe('access-1');
		expect(kept()).toStrictEqual(['refresh-1', true]);
	});

	it('stays signed out when the credentials are refused', async () => {
		const { session, createToken } = setUp();
		createToken.mockRejectedValue(REFUSED);

		await expect(session.signIn('ada', 'wrong password!', false)).rejects.toBe(REFUSED);
		expect(session.signedIn.value).toBe(false);
	});

	it('signs out, forgetting both tokens', async () => {
		const { session, kept } = setUp();
		await session.signIn('ada', 'correct horse battery', false);
		session.signOut();

		expect(session.signedIn.value).toBe(false);
		expect(session.accessToken()).toBeUndefined();
		expect(kept()[0]).toBeUndefined();
	});
});

describe('session fetch', () => {
	it.each([
		['a request that carried no token', HTTP_OK, PROFILE_URL],
		['a request that carried no token', HTTP_UNAUTHORIZED, PROFILE_URL],
		['a request carrying a token the session no longer holds', HTTP_UNAUTHORIZED, withToken('access-0')],
	])('gives back the answer to %s, a %d, as it is, renewing nothing', async (_case, status, input) => {
		const { session, send, refreshToken } = setUp();
		send.mockResolvedValue(answer(status));
		const response = await session.fetch(input);

		expect(response.status).toBe(status);
		expect(send).toHaveBeenCalledOnce();
		expect(refreshToken).not.toHaveBeenCalled();
	});
});

describe('session fetch with an expired token', () => {
	it('renews it once for requests refused together, and sends each again with the new one', async () => {
		const { session, send, refreshToken, sentTokens } = setUp();
		await session.signIn('ada', 'correct horse battery', false);
		send
			.mockResolvedValueOnce(answer(HTTP_UNAUTHORIZED))
			.mockResolvedValueOnce(answer(HTTP_UNAUTHORIZED))
			.mockResolvedValue(answer(HTTP_OK));
		const [first, second] = await Promise.all([
			session.fetch(withToken('access-1')),
			session.fetch(withToken('access-1')),
		]);

		expect([first.status, second.status]).toStrictEqual([HTTP_OK, HTTP_OK]);
		expect(refreshToken).toHaveBeenCalledOnce();
		expect(sentTokens().slice(2)).toStrictEqual(['Bearer access-2', 'Bearer access-2']);
	});

	it('sends a request refused for a token already renewed again, with the current one', async () => {
		const { session, send, refreshToken, sentTokens } = setUp('refresh-0');
		await session.ready;
		send.mockResolvedValueOnce(answer(HTTP_UNAUTHORIZED)).mockResolvedValue(answer(HTTP_OK));
		await session.fetch(withToken('access-1'));

		expect(refreshToken).toHaveBeenCalledOnce();
		expect(sentTokens()).toStrictEqual(['Bearer access-1', 'Bearer access-2']);
	});

	it('gives back the 401, and ends the session, when the token cannot be renewed', async () => {
		const { session, send, refreshToken } = setUp();
		await session.signIn('ada', 'correct horse battery', false);
		refreshToken.mockRejectedValue(REFUSED);
		send.mockResolvedValue(answer(HTTP_UNAUTHORIZED));
		const response = await session.fetch(withToken('access-1'));

		expect(response.status).toBe(HTTP_UNAUTHORIZED);
		expect(send).toHaveBeenCalledOnce();
		expect(session.signedIn.value).toBe(false);
	});
});

/** A kept session whose restore failed for want of a network: signed in, with its refresh token and no access token. */
const restoredOffline = async (): Promise<Setup> => {
	const setup = setUp('refresh-0', new TypeError('Failed to fetch'));
	await setup.session.ready;
	return setup;
};

describe('session fetch for a kept session without an access token yet', () => {
	it('waits for the session being restored, and sends the request signed in', async () => {
		const { session, send, refreshToken, sentTokens } = setUp('refresh-0');
		send.mockResolvedValue(answer(HTTP_OK));
		await session.fetch(PROFILE_URL);

		expect(refreshToken).toHaveBeenCalledOnce();
		expect(sentTokens()).toStrictEqual(['Bearer access-2']);
	});

	it('tries the exchange again after a restore made offline, and sends the request signed in', async () => {
		const { session, send, refreshToken, sentTokens } = await restoredOffline();
		send.mockResolvedValue(answer(HTTP_OK));
		await session.fetch(PROFILE_URL);

		expect(refreshToken).toHaveBeenCalledTimes(2);
		expect(sentTokens()).toStrictEqual(['Bearer access-2']);
	});

	it('fails as a network failure, sending nothing, while it is still offline', async () => {
		const { session, send, refreshToken } = await restoredOffline();
		refreshToken.mockRejectedValue(new TypeError('Failed to fetch'));

		await expect(session.fetch(PROFILE_URL)).rejects.toThrow(TypeError);
		expect(send).not.toHaveBeenCalled();
		expect(session.signedIn.value).toBe(true);
	});

	it('ends the session the API refuses, and sends the request signed out', async () => {
		const { session, send, refreshToken, sentTokens } = await restoredOffline();
		refreshToken.mockRejectedValue(REFUSED);
		send.mockResolvedValue(answer(HTTP_OK));
		await session.fetch(PROFILE_URL);

		expect(session.signedIn.value).toBe(false);
		expect(sentTokens()).toStrictEqual(['none']);
	});
});
