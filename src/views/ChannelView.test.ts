import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel, video } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { failureHeading, tryAgain } from '@/components/testing';
import { routerAt, withRouterAndApi } from '@/router/testing';
import { type SignedOutVisit, visitSignedOut } from '@/session/testing';
import ChannelView from '@/views/ChannelView.vue';

const HANDLE = channel().handle;
const CHANNEL_PATH = `/handles/${encodeURIComponent(HANDLE)}`;
const SUBSCRIBERS_PATH = `/channels/${channel().id}/subscribers`;

/** A script address among the channel's links, which must not become one: put together, as it is data under test. */
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');

/** The fixture channel with everything its page can show. */
const FULL_CHANNEL = {
	...channel(),
	bannerUrl: 'https://cdn.streamy.test/banners/cold-water-club.webp',
	description: 'Swims in cold water.\nMostly at night.',
	links: [
		{ title: 'Tide tables', url: 'https://coldwater.club/tides' },
		{ title: 'Not a page', url: SCRIPT_URL },
	],
};

/** Every request the page makes, answered: the channel, its subscriber count, and one page of its videos. */
const answered = (found: Answer = [HTTP_OK, FULL_CHANNEL]): Routes => ({
	[CHANNEL_PATH]: [found],
	[SUBSCRIBERS_PATH]: [[HTTP_OK, { channelId: channel().id, count: 48_200 }]],
	'/videos': [[HTTP_OK, { items: [video()] }]],
});

/** The channel page for the fixture handle, once its requests, and those of its parts, have settled. */
const mountChannel = async (routes: Routes): Promise<MountedWithApi> => {
	// The router is already at the channel, so its own first navigation does not retitle the document after the page.
	const router = await routerAt(`/${HANDLE}`);
	const mounted = await mountWithApi(routes, () =>
		mount(ChannelView, { props: { handle: HANDLE }, global: { plugins: [router] } }),
	);
	await flushPromises();
	return mounted;
};

/** Each request's path and query. */
const requested = (requests: readonly Request[]): readonly string[] =>
	requests.map((request) => `${new URL(request.url).pathname}${new URL(request.url).search}`);

describe('channel page', () => {
	it('shows its banner, avatar, title, handle, subscribers, when it joined and its description', async () => {
		const { wrapper } = await mountChannel(answered());

		expect(wrapper.get('.banner').attributes('src')).toBe(FULL_CHANNEL.bannerUrl);
		expect(wrapper.get('.avatar').attributes('src')).toBe(channel().avatarUrl);
		expect(wrapper.get('h1').text()).toBe('Cold Water Club');
		expect(wrapper.findAll('.identity .facts span').map((fact) => fact.text())).toStrictEqual([
			'@coldwaterclub',
			'48.2K subscribers',
			'Joined October 2026',
		]);
		expect(wrapper.get('.description').text()).toBe(FULL_CHANNEL.description);
	});

	it('links only the web addresses among its links', async () => {
		const { wrapper } = await mountChannel(answered());
		const links = wrapper.findAll('.links a');

		expect(links.map((link) => link.text())).toStrictEqual(['Tide tables']);
		expect(links[0]?.attributes()).toMatchObject({
			href: 'https://coldwater.club/tides',
			rel: 'nofollow ugc noopener',
		});
	});

	it('lists its published videos as cards', async () => {
		const { wrapper, sentRequests } = await mountChannel(answered());

		expect(requested(sentRequests())).toContain(`/videos?channelId=${channel().id}&status=published`);
		expect(wrapper.get('.channel-lists').attributes('aria-label')).toBe('Videos');
		expect(wrapper.findAll('.video-card .card-title').map((title) => title.text())).toStrictEqual([video().title]);
	});

	it('titles the document after the channel', async () => {
		await mountChannel(answered());
		expect(document.title).toBe('Cold Water Club · Streamy');
	});
});

describe('channel page, with parts missing', () => {
	it('leaves out the banner, description, links and subscriber count it does not have', async () => {
		const { wrapper } = await mountChannel({ ...answered([HTTP_OK, channel()]), [SUBSCRIBERS_PATH]: [UNAVAILABLE] });

		expect(wrapper.find('.banner').exists()).toBe(false);
		expect(wrapper.find('.description').exists()).toBe(false);
		expect(wrapper.find('.links').exists()).toBe(false);
		expect(wrapper.findAll('.identity .facts span').map((fact) => fact.text())).toStrictEqual([
			'@coldwaterclub',
			'Joined October 2026',
		]);
	});

	it('leaves out the avatar of a channel without one', async () => {
		// JSON leaves the undefined avatar out, as the API does for a channel without one.
		const { wrapper } = await mountChannel(answered([HTTP_OK, { ...channel(), avatarUrl: undefined }]));
		expect(wrapper.find('.identity img').exists()).toBe(false);
	});

	it('says so when the channel has no videos yet', async () => {
		const { wrapper } = await mountChannel({ ...answered(), '/videos': [[HTTP_OK, { items: [] }]] });
		expect(wrapper.get('.choices + p').text()).toBe('No videos yet.');
	});
});

describe('channel page, when it cannot be shown', () => {
	it('says it is loading until the channel arrives', () => {
		const wrapper = mount(ChannelView, { props: { handle: HANDLE }, ...withRouterAndApi(answered()) });
		expect(wrapper.get('[role="status"]').text()).toBe('Loading the channel…');
	});

	it('says a handle nobody holds is not available', async () => {
		const { wrapper } = await mountChannel(answered([HTTP_NOT_FOUND, { message: 'No channel holds that handle.' }]));

		expect(wrapper.get('h1').text()).toBe("This channel isn't available");
		expect(wrapper.get('h1 + p').text()).toBe('Its handle may have changed, or it may have been removed.');
	});

	it('reports any other failure, and asks for the channel again on "Try again"', async () => {
		const { wrapper, sentRequests } = await mountChannel({
			...answered(),
			[CHANNEL_PATH]: [UNAVAILABLE, [HTTP_OK, FULL_CHANNEL]],
		});
		expect(failureHeading(wrapper)).toBe('The channel could not be loaded');
		await tryAgain(wrapper);
		expect(requested(sentRequests()).filter((path) => path === CHANNEL_PATH)).toHaveLength(2);
		expect(wrapper.find('#channel-title').exists()).toBe(true);
	});
});

const PLAYLIST_ID = 'c3d4e5f6-0001-4c00-8000-000000000001';

/** The whole app at `path` on the fixture channel, its playlists answered with `playlists`. */
const visitChannel = async (path: string, playlists: Answer): Promise<SignedOutVisit> =>
	visitSignedOut(path, { ...answered(), '/playlists': [playlists] });

const PLAYLISTS: Answer = [
	HTTP_OK,
	{
		items: [
			{
				id: PLAYLIST_ID,
				createdAt: '2026-10-01T09:00:00Z',
				updatedAt: '2026-10-02T09:00:00Z',
				title: 'Winter swims',
				kind: 'user',
				visibility: 'public',
				itemCount: 6,
			},
		],
	},
];

describe('channel page tabs', () => {
	it('offer the videos and the playlists, marking the one shown', async () => {
		const { wrapper } = await visitChannel(`/${HANDLE}`, PLAYLISTS);

		expect(wrapper.findAll('.choice').map((choice) => choice.attributes('href'))).toStrictEqual([
			`/${HANDLE}`,
			`/${HANDLE}/playlists`,
		]);
		expect(wrapper.get('.choice[aria-current="page"]').text()).toBe('Videos');
	});

	it("show the channel's public playlists on their own tab", async () => {
		const { wrapper, sentRequests } = await visitChannel(`/${HANDLE}/playlists`, PLAYLISTS);

		expect(requested(sentRequests())).toContain(`/playlists?channelId=${channel().id}`);
		expect(wrapper.get('.choice[aria-current="page"]').text()).toBe('Playlists');
		expect(wrapper.get('.playlist-card .card-link').attributes('href')).toBe(`/playlist/${PLAYLIST_ID}`);
		expect(wrapper.get('.playlist-card .duration').text()).toBe('6 videos');
	});

	it("keep the channel's title on the document when moving between them", async () => {
		const { wrapper } = await visitChannel(`/${HANDLE}`, PLAYLISTS);
		await wrapper.findAll('.choice')[1]?.trigger('click');
		await flushPromises();

		expect(wrapper.get('.choice[aria-current="page"]').text()).toBe('Playlists');
		expect(document.title).toBe('Cold Water Club · Streamy');
	});

	it("give the document the next page's title once the channel is left", async () => {
		const { router } = await visitChannel(`/${HANDLE}`, PLAYLISTS);
		await router.push('/no/such/page');
		await flushPromises();

		expect(document.title).toBe('Page not found · Streamy');
	});

	it('say so when the channel has no public playlists', async () => {
		const { wrapper } = await visitChannel(`/${HANDLE}/playlists`, [HTTP_OK, { items: [] }]);
		expect(wrapper.get('.choices + p').text()).toBe('This channel has no public playlists yet.');
	});
});
