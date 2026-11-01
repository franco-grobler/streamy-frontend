import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel } from '@/api/testing/fixtures';
import { stubApi } from '@/api/testing/stub-api';
import type { Answer } from '@/api/testing/stub-fetch';
import ChannelByline from '@/components/ChannelByline.vue';

const HTTP_OK = 200;
const HTTP_UNAVAILABLE = 503;
const CHANNEL_ID = channel().id;

/** The byline for the fixture channel, which the API answers with `answers` in turn. */
const mountByline = async (...answers: readonly Answer[]): Promise<VueWrapper> => {
	const { plugin } = stubApi({ [`/channels/${CHANNEL_ID}`]: answers });
	const wrapper = mount(ChannelByline, { props: { channelId: CHANNEL_ID }, global: { plugins: [plugin] } });
	await flushPromises();
	return wrapper;
};

describe('channel byline', () => {
	it("shows the channel's avatar, name and handle", async () => {
		const wrapper = await mountByline([HTTP_OK, channel()]);

		expect(wrapper.get('.avatar').attributes()).toMatchObject({
			src: 'https://cdn.streamy.test/avatars/cold-water-club.webp',
			alt: '',
		});
		expect(wrapper.get('.name').text()).toBe('Cold Water Club');
		expect(wrapper.get('.handle').text()).toBe('@coldwaterclub');
	});

	it('leaves the avatar out for a channel without one', async () => {
		const wrapper = await mountByline([HTTP_OK, { ...channel(), avatarUrl: undefined }]);
		expect(wrapper.find('img').exists()).toBe(false);
		expect(wrapper.get('.name').text()).toBe('Cold Water Club');
	});

	it('stays empty when the channel cannot be loaded', async () => {
		const wrapper = await mountByline([HTTP_UNAVAILABLE, { message: 'Try again later.' }]);
		expect(wrapper.get('.byline').text()).toBe('');
	});
});
