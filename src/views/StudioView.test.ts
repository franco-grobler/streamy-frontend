import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel, ownProfile, studioVideo } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { failureHeading, submitForm, tryAgain } from '@/components/testing';
import { routerAt } from '@/router/testing';
import { formProblem, sessionAt } from '@/session/testing';
import StudioView from '@/views/StudioView.vue';

const KEY = `streamy.own-channel.${ownProfile().id}`;
const PROFILE: Answer = [HTTP_OK, ownProfile()];
const CHANNEL_PATH = `/channels/${channel().id}`;
const NOT_FOUND: Answer = [HTTP_NOT_FOUND, { message: 'Not found.' }];
const VIDEOS: Answer = [
	HTTP_OK,
	{ items: [studioVideo(1, 'published'), studioVideo(2, 'draft', 'private'), studioVideo(3, 'failed')] },
];

/** The studio, signed in, with the API answering from `routes`; `remembered` is the channel this device knows. */
const mountStudio = async (routes: Routes, remembered?: string): Promise<VueWrapper> => {
	localStorage.clear();
	if (remembered !== undefined) {
		localStorage.setItem(KEY, remembered);
	}
	const { plugins } = await sessionAt('/', true);
	const { wrapper } = await mountWithApi(routes, () => mount(StudioView, { global: { plugins: [...plugins] } }));
	return wrapper;
};

/** The studio on the channel this device remembers, its profile read as often as `profiles` answers. */
const mountRemembered = async (profiles: readonly Answer[] = [PROFILE]): Promise<VueWrapper> =>
	mountStudio({ '/users/me': profiles, [CHANNEL_PATH]: [[HTTP_OK, channel()]], '/videos': [VIDEOS] }, channel().id);

const statusesOf = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('.status').map((status) => status.text());

describe('studio', () => {
	it('shows the channel this device remembers, and its videos in every state', async () => {
		const wrapper = await mountRemembered();

		expect(wrapper.get('.own-channel').text()).toContain('Cold Water Club');
		expect(wrapper.get('.own-channel a').attributes('href')).toBe('/@coldwaterclub');
		expect(statusesOf(wrapper)).toStrictEqual(['Published', 'Draft', 'Processing failed']);
	});

	it('says when the channel has no videos yet', async () => {
		const wrapper = await mountStudio(
			{ '/users/me': [PROFILE], [CHANNEL_PATH]: [[HTTP_OK, channel()]], '/videos': [[HTTP_OK, { items: [] }]] },
			channel().id,
		);
		expect(wrapper.get('.studio-videos').text()).toContain("You haven't uploaded a video yet.");
	});

	it('shows a channel without an avatar by its name alone', async () => {
		const bare = { ...channel(), avatarUrl: undefined };
		const wrapper = await mountStudio(
			{ '/users/me': [PROFILE], [CHANNEL_PATH]: [[HTTP_OK, bare]], '/videos': [VIDEOS] },
			channel().id,
		);
		expect(wrapper.find('.own-channel img').exists()).toBe(false);
	});

	it('says the studio could not be loaded when the remembered channel could not be read', async () => {
		const wrapper = await mountStudio({ '/users/me': [PROFILE], [CHANNEL_PATH]: [UNAVAILABLE] }, channel().id);
		expect(failureHeading(wrapper)).toBe('The studio could not be loaded');
		expect(localStorage.getItem(KEY)).toBe(channel().id);
	});

	it('says the studio could not be loaded, and tries again', async () => {
		const wrapper = await mountStudio({ '/users/me': [UNAVAILABLE, PROFILE] });
		expect(failureHeading(wrapper)).toBe('The studio could not be loaded');

		await tryAgain(wrapper);
		expect(wrapper.get('h2').text()).toBe('Which channel is yours?');
	});
});

describe('studio, before this device knows the channel', () => {
	it('asks which channel is yours, or to create one', async () => {
		const wrapper = await mountStudio({ '/users/me': [PROFILE] });

		expect(wrapper.get('h2').text()).toBe('Which channel is yours?');
		expect(wrapper.get('.claim-channel p:last-child a').attributes('href')).toBe('/channel/new?next=/studio');
	});

	it('takes the channel named by its handle as yours, and remembers it', async () => {
		const wrapper = await mountStudio({
			'/users/me': [PROFILE, PROFILE],
			'/handles/%40coldwaterclub': [[HTTP_OK, channel()]],
			[CHANNEL_PATH]: [[HTTP_OK, channel()]],
			'/videos': [VIDEOS],
		});
		await submitForm(wrapper, { handle: 'coldwaterclub' });

		expect(localStorage.getItem(KEY)).toBe(channel().id);
		expect(wrapper.get('.own-channel').text()).toContain('Cold Water Club');
	});

	it('says when no channel has that handle', async () => {
		const wrapper = await mountStudio({ '/users/me': [PROFILE], '/handles/%40nobody-here': [NOT_FOUND] });
		await submitForm(wrapper, { handle: '@nobody-here' });

		expect(wrapper.get('.field-error').text()).toBe('No channel has that handle.');
	});

	it('says when the channel could not be looked up', async () => {
		const wrapper = await mountStudio({ '/users/me': [PROFILE], '/handles/%40coldwaterclub': [UNAVAILABLE] });
		await submitForm(wrapper, { handle: 'coldwaterclub' });

		expect(formProblem(wrapper)).toBe('Your channel could not be looked up. Try again in a moment.');
	});

	it('forgets a remembered channel that no longer exists, and asks again', async () => {
		const wrapper = await mountStudio({ '/users/me': [PROFILE], [CHANNEL_PATH]: [NOT_FOUND] }, channel().id);

		expect(wrapper.get('h2').text()).toBe('Which channel is yours?');
		expect(localStorage.getItem(KEY)).toBeNull();
	});
});

describe('studio, on a channel that is not yours', () => {
	it('says which channel this browser remembers, and forgets it on "Not yours?", asking again', async () => {
		const wrapper = await mountRemembered([PROFILE, PROFILE]);
		expect(wrapper.get('.remembered').text()).toContain('This browser remembers this channel as yours.');

		await wrapper.get('.remembered button').trigger('click');
		await flushPromises();
		expect(localStorage.getItem(KEY)).toBeNull();
		expect(wrapper.get('h2').text()).toBe('Which channel is yours?');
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
