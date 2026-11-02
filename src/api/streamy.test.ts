import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/api-error';
import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { createStreamyApi } from '@/api/streamy';
import { HTTP_NOT_FOUND } from '@/api/testing/http';
import { stubFetch } from '@/api/testing/stub-fetch';

const BASE_URL = 'https://api.streamy.test';
const VIDEO_ID = '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6';
const PLAYLIST_ID = '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e';
const ITEM_ID = '9d8e7f60-5a4b-4c3d-9e2f-1a0b9c8d7e6f';

/** What a domain method put on the wire: `METHOD /path?query`, and the JSON body if it sent one. */
interface Sent {
	readonly request: string;
	readonly body: unknown;
}

/**
 * Calls a method against an API that answers 404, so the request is checked without a response fixture: the generated
 * methods differ only in the request they build.
 */
const send = async (call: (api: StreamyApi) => Promise<unknown>): Promise<Sent> => {
	const { fetch: fetchStub, sentRequests } = stubFetch([HTTP_NOT_FOUND, { message: 'Not found.' }]);
	await expect(call(createStreamyApi({ baseUrl: BASE_URL, fetch: fetchStub }))).rejects.toBeInstanceOf(ApiError);
	const [request] = sentRequests();
	const url = new URL(request?.url ?? '');
	const text = (await request?.text()) ?? '';
	return {
		request: `${request?.method ?? ''} ${url.pathname}${url.search}`,
		body: text === '' ? undefined : JSON.parse(text),
	};
};

/** One shape of generated method, the call that exercises it, and what it should send. */
interface Case {
	readonly shape: string;
	readonly call: (api: StreamyApi) => Promise<unknown>;
	readonly sent: Sent;
}

const NO_BODY = undefined;

const CASES: readonly Case[] = [
	{
		shape: 'takes no parameters',
		call: async (api) => api.users.getOwnProfile(),
		sent: { request: 'GET /users/me', body: NO_BODY },
	},
	{
		shape: 'takes a path parameter',
		call: async (api) => api.playlists.getPlaylist(PLAYLIST_ID),
		sent: { request: `GET /playlists/${PLAYLIST_ID}`, body: NO_BODY },
	},
	{
		shape: 'takes path parameters in path order, then the body',
		call: async (api) => api.playlists.movePlaylistItem(PLAYLIST_ID, ITEM_ID, { afterItemId: VIDEO_ID }),
		sent: { request: `PATCH /playlists/${PLAYLIST_ID}/items/${ITEM_ID}`, body: { afterItemId: VIDEO_ID } },
	},
	{
		shape: 'defaults an optional query to none',
		call: async (api) => api.feed.getTrendingFeed(),
		sent: { request: 'GET /feed/trending', body: NO_BODY },
	},
	{
		shape: 'sends an optional query it is given',
		call: async (api) => api.feed.getTrendingFeed({ region: 'ZA' }),
		sent: { request: 'GET /feed/trending?region=ZA', body: NO_BODY },
	},
	{
		shape: 'sends a required query',
		call: async (api) => api.search.search({ q: 'cats' }),
		sent: { request: 'GET /search?q=cats', body: NO_BODY },
	},
	{
		shape: 'sends a required body',
		call: async (api) => api.authentication.createToken({ username: 'ada', password: 'correct-horse' }),
		sent: { request: 'POST /auth/token', body: { username: 'ada', password: 'correct-horse' } },
	},
	{
		shape: 'leaves out an optional body it is not given',
		call: async (api) => api.video.publishVideo(VIDEO_ID),
		sent: { request: `POST /videos/${VIDEO_ID}/publish`, body: NO_BODY },
	},
	{
		shape: 'sends an optional body it is given',
		call: async (api) => api.video.publishVideo(VIDEO_ID, { visibility: 'unlisted' }),
		sent: { request: `POST /videos/${VIDEO_ID}/publish`, body: { visibility: 'unlisted' } },
	},
];

describe('a generated domain method', () => {
	it.each(CASES)('$shape', async ({ call, sent }) => {
		await expect(send(call)).resolves.toStrictEqual(sent);
	});
});
