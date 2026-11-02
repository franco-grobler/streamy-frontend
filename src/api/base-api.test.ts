import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';

import { ApiError } from '@/api/api-error';
import { BaseApi } from '@/api/base-api';
import { type ApiClientOptions, createApiClient } from '@/api/client';
import { getPlaylist, type GetPlaylistResponse } from '@/api/generated';

const BASE_URL = 'https://api.streamy.test';
const PLAYLIST_ID = '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e';
const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;

/** A response the spec allows: an empty Watch Later playlist. */
const PLAYLIST: GetPlaylistResponse = {
	playlist: {
		id: PLAYLIST_ID,
		createdAt: '2026-10-30T12:00:00Z',
		updatedAt: '2026-10-30T12:00:00Z',
		title: 'Watch later',
		kind: 'watch-later',
		visibility: 'private',
		itemCount: 0,
	},
	items: { items: [] },
};

/** The smallest domain API: one operation, so the tests exercise BaseApi itself. */
class PlaylistProbeApi extends BaseApi {
	public async playlist(id: string): Promise<GetPlaylistResponse> {
		return this.send(getPlaylist, { path: { id } });
	}
}

interface Arranged {
	readonly api: PlaylistProbeApi;
	readonly fetchStub: ReturnType<typeof vi.fn<typeof fetch>>;
	readonly sentRequest: () => Request;
}

/** A probe API whose fetch answers with `body` and `status`. */
const arrange = (status: number, body: unknown, options: Pick<ApiClientOptions, 'accessToken'> = {}): Arranged => {
	const fetchStub = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body, { status }));
	const api = new PlaylistProbeApi(createApiClient({ ...options, baseUrl: BASE_URL, fetch: fetchStub }));
	const sentRequest = (): Request => {
		const input = fetchStub.mock.lastCall?.[0];
		if (!(input instanceof Request)) {
			throw new TypeError('fetch was not called with a Request');
		}
		return input;
	};
	return { api, fetchStub, sentRequest };
};

describe('a domain API request', () => {
	it('resolves to the response body, requested from the operation path under the base URL', async () => {
		const { api, sentRequest } = arrange(HTTP_OK, PLAYLIST);

		await expect(api.playlist(PLAYLIST_ID)).resolves.toStrictEqual(PLAYLIST);
		expect(sentRequest().url).toBe(`${BASE_URL}/playlists/${PLAYLIST_ID}`);
	});

	it('sends the current access token as a bearer token', async () => {
		const { api, sentRequest } = arrange(HTTP_OK, PLAYLIST, { accessToken: () => 'token-1' });

		await api.playlist(PLAYLIST_ID);

		expect(sentRequest().headers.get('Authorization')).toBe('Bearer token-1');
	});

	it('sends no Authorization header without a token source', async () => {
		const { api, sentRequest } = arrange(HTTP_OK, PLAYLIST);

		await api.playlist(PLAYLIST_ID);

		expect(sentRequest().headers.has('Authorization')).toBe(false);
	});

	it('uses the global fetch when none is given', async () => {
		const globalFetch = vi.fn<typeof fetch>().mockResolvedValue(Response.json(PLAYLIST, { status: HTTP_OK }));
		vi.stubGlobal('fetch', globalFetch);
		const api = new PlaylistProbeApi(createApiClient({ baseUrl: BASE_URL }));

		await api.playlist(PLAYLIST_ID);

		expect(globalFetch).toHaveBeenCalledOnce();
	});
});

describe('a domain API failure', () => {
	it('rejects with an ApiError carrying the status and body of a non-2xx response', async () => {
		const body = { message: 'No such playlist.' };
		const { api } = arrange(HTTP_NOT_FOUND, body);

		await expect(api.playlist(PLAYLIST_ID)).rejects.toMatchObject({ name: 'ApiError', status: HTTP_NOT_FOUND, body });
	});

	it('rejects a 2xx response the spec does not allow with the validation error', async () => {
		const { api } = arrange(HTTP_OK, { ...PLAYLIST, playlist: { ...PLAYLIST.playlist, kind: 'favourites' } });

		await expect(api.playlist(PLAYLIST_ID)).rejects.toBeInstanceOf(ZodError);
	});

	it('rejects a request the spec does not allow without sending it', async () => {
		const { api, fetchStub } = arrange(HTTP_OK, PLAYLIST);

		await expect(api.playlist('not-a-uuid')).rejects.toBeInstanceOf(ZodError);
		expect(fetchStub).not.toHaveBeenCalled();
	});

	it('rejects with the original error when no response arrived', async () => {
		const offline = new TypeError('Failed to fetch');
		const fetchStub = vi.fn<typeof fetch>().mockRejectedValue(offline);
		const api = new PlaylistProbeApi(createApiClient({ baseUrl: BASE_URL, fetch: fetchStub }));

		await expect(api.playlist(PLAYLIST_ID)).rejects.toBe(offline);
	});
});

describe(ApiError, () => {
	it('names the status in its message', () => {
		const error = new ApiError(HTTP_NOT_FOUND, {});
		expect(error.message).toBe('The Streamy API answered with status 404.');
		expect(error.name).toBe('ApiError');
	});
});
