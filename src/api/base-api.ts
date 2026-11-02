import type { Client } from '@/api/generated/client';

/** A generated SDK function, called with this API's client and so resolving to its data. */
type Operation<TOptions, TData> = (
	options: TOptions & { readonly client: Client; readonly throwOnError: true },
) => Promise<{ readonly data: TData }>;

/**
 * The base of every domain API (`PlaylistsApi`, `VideosApi`, ...). It owns the client, so a domain API names the
 * operation and its parameters and never touches transport: a call resolves to the response's data, or rejects with an
 * `ApiError` (see `createApiClient`).
 */
export abstract class BaseApi {
	readonly #client: Client;

	public constructor(client: Client) {
		this.#client = client;
	}

	/** Calls a generated operation with this API's client and resolves to its data. */
	protected async send<TOptions, TData>(operation: Operation<TOptions, TData>, options: TOptions): Promise<TData> {
		const { data } = await operation({ ...options, client: this.#client, throwOnError: true });
		return data;
	}
}
