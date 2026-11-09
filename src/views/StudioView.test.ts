import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel, NO_CHANNEL, ownChannel, studioVideo } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { failureHeading, tryAgain } from '@/components/testing';
import { routerAt } from '@/router/testing';
import { mountWithSession, sessionAt } from '@/session/testing';
import StudioView from '@/views/StudioView.vue';
import { mountSignedIn } from '@/views/testing';

const VIDEOS: Answer = [
	HTTP_OK,
	{ items: [studioVideo(1, 'published'), studioVideo(2, 'draft', 'private'), studioVideo(3, 'failed')] },
];

/** The studio, signed in, with the API answering from `routes`. */
const mountStudio = async (routes: Routes): Promise<VueWrapper> => {
	const { wrapper } = await mountSignedIn(routes, () => mount(StudioView));
	return wrapper;
};

/** The studio on the viewer's channel, its videos answered with `videos`, and the channel itself with `own`. */
const mountOwn = async (videos = VIDEOS, own: unknown = channel()): Promise<VueWrapper> =>
	mountStudio({ ...ownChannel([HTTP_OK, own]), '/videos': [videos] });

const statusesOf = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('.status').map((status) => status.text());

describe('studio', () => {
	it("shows the viewer's channel, as the API says, and its videos in every state", async () => {
		const wrapper = await mountOwn();

		expect(wrapper.get('.own-channel').text()).toContain('Cold Water Club');
		expect(wrapper.get('.own-channel a').attributes('href')).toBe('/@coldwaterclub');
		expect(statusesOf(wrapper)).toStrictEqual(['Published', 'Draft', 'Processing failed']);
	});

	it('leads to uploading, the channel settings and analytics, and asks nothing of whose channel it is', async () => {
		const wrapper = await mountOwn();

		expect(wrapper.findAll('.actions a').map((link) => link.text())).toStrictEqual([
			'Upload a video',
			'Channel settings',
			'Analytics',
		]);
		expect(wrapper.find('form').exists()).toBe(false);
	});

	it('says when the channel has no videos yet', async () => {
		const wrapper = await mountOwn([HTTP_OK, { items: [] }]);
		expect(wrapper.get('.studio-videos').text()).toContain("You haven't uploaded a video yet.");
	});

	it('shows a channel without an avatar by its name alone', async () => {
		const wrapper = await mountOwn(VIDEOS, { ...channel(), avatarUrl: undefined });
		expect(wrapper.find('.own-channel img').exists()).toBe(false);
	});
});

describe('studio, for a viewer with no channel', () => {
	it('offers to create one, and to come back to the studio after', async () => {
		const { wrapper } = await mountWithSession(ownChannel(NO_CHANNEL), { path: '/studio' }, () => mount(StudioView));

		expect(wrapper.get('.no-own-channel').text()).toContain("You don't have a channel yet.");
		expect(wrapper.get('.no-own-channel a').attributes('href')).toBe('/channel/new?next=/studio');
		expect(wrapper.find('.own-channel').exists()).toBe(false);
	});
});

describe('studio, when the channel cannot be found out', () => {
	it('says the studio could not be loaded, and tries again', async () => {
		const wrapper = await mountStudio({ ...ownChannel(UNAVAILABLE, [HTTP_OK, channel()]), '/videos': [VIDEOS] });
		expect(failureHeading(wrapper)).toBe('The studio could not be loaded');

		await tryAgain(wrapper);
		expect(wrapper.get('.own-channel').text()).toContain('Cold Water Club');
	});

	it('takes a 404 that is not the API saying so (a proxy, an older server) for a failure, not for no channel', async () => {
		const wrapper = await mountStudio(ownChannel([HTTP_NOT_FOUND, '404 page not found\n']));

		expect(wrapper.find('.no-own-channel').exists()).toBe(false);
		expect(wrapper.find('.studio').exists()).toBe(false);
	});
});

describe('studio route', () => {
	it('is only for someone signed in', async () => {
		const router = await routerAt('/studio');
		expect(router.currentRoute.value.fullPath).toBe('/sign-in?next=/studio');
	});

	it('is reached by its address when signed in', async () => {
		const { router } = await sessionAt('/studio', true);
		expect(router.currentRoute.value.name).toBe('studio');
	});
});
