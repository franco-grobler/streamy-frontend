import { ApiError } from '@/api/api-error';
import { type Client, createClient, createConfig } from '@/api/generated/client';

export interface ApiClientOptions {
	/** Where the API is served, e.g. `https://api.streamy.example`. */
	readonly baseUrl: string;
	/** The current access token, read on every request to an operation that needs one. */
	readonly accessToken?: () => string | undefined;
	/** The fetch implementation; tests pass a stub. */
	readonly fetch?: typeof fetch;
}

/**
 * Builds the HTTP client every domain API shares. Operations throw rather than return their error:
 *
 * - A response with a non-2xx status becomes an {@link ApiError}.
 * - A request or a 2xx response that the spec does not allow rejects with the validator's `ZodError`; an invalid request
 *   is never sent.
 * - A request that never got a response (offline, DNS, CORS) rejects with the error fetch raised.
 */
export const createApiClient = ({ baseUrl, accessToken, fetch: fetchImpl }: ApiClientOptions): Client => {
	const client = createClient(
		createConfig({
			baseUrl,
			throwOnError: true,
			...(accessToken === undefined ? {} : { auth: accessToken }),
			...(fetchImpl === undefined ? {} : { fetch: fetchImpl }),
		}),
	);
	/* Validation failures reach this interceptor too, with the 2xx response they rejected: only a non-2xx response is
	 * the API's error. */
	client.interceptors.error.use((body, response) =>
		response === undefined || response.ok ? body : new ApiError(response.status, body),
	);
	return client;
};
