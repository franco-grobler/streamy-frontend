import { type Ref, shallowRef } from 'vue';

import { ApiError } from '@/api/api-error';
import type { AuthenticationApi } from '@/api/domains/authentication-api.gen';
import { HTTP_UNAUTHORIZED } from '@/api/http-status';
import type { TokenStore } from '@/session/token-store';

/** The token calls a session makes, through a client that sends no token of its own: a refresh never refreshes itself. */
export type TokenCalls = Pick<AuthenticationApi, 'createToken' | 'refreshToken'>;

type TokenPair = Awaited<ReturnType<TokenCalls['createToken']>>;

const bearer = (token: string): string => `Bearer ${token}`;

/**
 * Who is signed in, and the tokens that say so. The access token (five minutes) is held in memory; the refresh token
 * (two hours) is also kept in a {@link TokenStore}, so a reload signs the viewer back in. There is no revocation in the
 * API: signing out forgets both tokens here, and they expire on their own.
 */
export class Session {
	/** Whether someone is signed in. Before `ready`, whether a session was kept from an earlier visit. */
	public readonly signedIn: Readonly<Ref<boolean>>;

	/** Settles once a kept session has been restored, or found to have ended. */
	public readonly ready: Promise<void>;

	readonly #calls: TokenCalls;

	readonly #store: TokenStore;

	readonly #send: (request: Request) => Promise<Response>;

	readonly #signedIn = shallowRef(false);

	#access: string | undefined;

	#refresh: string | undefined;

	#exchanging: Promise<boolean> | undefined;

	public constructor(
		calls: TokenCalls,
		store: TokenStore,
		send: (request: Request) => Promise<Response> = async (request): Promise<Response> => fetch(request),
	) {
		this.#calls = calls;
		this.#store = store;
		this.#send = send;
		this.#refresh = store.read();
		this.#signedIn.value = this.#refresh !== undefined;
		this.signedIn = this.#signedIn;
		this.ready = this.#restore();
	}

	/** The access token, for the API client to send with each request. */
	public readonly accessToken = (): string | undefined => this.#access;

	/**
	 * The fetch the API client uses. A request that carried an access token and was answered 401 has its token exchanged,
	 * once however many requests failed together, and is sent again.
	 */
	public readonly fetch = async (input: RequestInfo | URL): Promise<Response> => {
		const request = new Request(input);
		const retry = request.clone();
		const response = await this.#send(request);
		const sent = request.headers.get('Authorization');
		const token = response.status === HTTP_UNAUTHORIZED && sent !== null ? await this.#tokenNewerThan(sent) : undefined;
		if (token === undefined) {
			return response;
		}
		retry.headers.set('Authorization', bearer(token));
		return this.#send(retry);
	};

	/** Signs in, keeping the session in this browser when `remember`, else for this tab. Rejects as the API answers. */
	public async signIn(username: string, password: string, remember: boolean): Promise<void> {
		const pair = await this.#calls.createToken({ username, password });
		this.#hold(pair);
		this.#store.keep(pair.refresh, remember);
	}

	/** Forgets the session here; its tokens expire on their own. */
	public signOut(): void {
		this.#access = undefined;
		this.#refresh = undefined;
		this.#store.clear();
		this.#signedIn.value = false;
	}

	#hold({ access, refresh }: Readonly<TokenPair>): void {
		this.#access = access;
		this.#refresh = refresh;
		this.#signedIn.value = true;
	}

	async #restore(): Promise<void> {
		await this.#exchange();
	}

	/** A token newer than `sent` to try: one another request already got, or a fresh exchange's, if it succeeds. */
	async #tokenNewerThan(sent: string): Promise<string | undefined> {
		if ((this.#access === undefined || sent === bearer(this.#access)) && !(await this.#exchange())) {
			return undefined;
		}
		return this.#access;
	}

	/** Exchanges the refresh token for a new pair, one exchange at a time. Resolves to whether the session lives on. */
	async #exchange(): Promise<boolean> {
		this.#exchanging ??= this.#exchangeOnce();
		try {
			return await this.#exchanging;
		} finally {
			this.#exchanging = undefined;
		}
	}

	async #exchangeOnce(): Promise<boolean> {
		const refresh = this.#refresh;
		if (refresh === undefined) {
			this.#signedIn.value = false;
			return false;
		}
		try {
			this.#renew(await this.#calls.refreshToken({ refresh }));
			return true;
		} catch (error) {
			this.#endIfRefused(error);
			return false;
		}
	}

	#renew(pair: Readonly<TokenPair>): void {
		this.#hold(pair);
		this.#store.replace(pair.refresh);
	}

	/** An expired or unknown refresh token ends the session; any other failure (offline) leaves it to try later. */
	#endIfRefused(error: unknown): void {
		if (error instanceof ApiError && error.status === HTTP_UNAUTHORIZED) {
			this.signOut();
		}
	}
}
