import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel, listedChannel } from '@/api/testing/fixtures';
import { HTTP_OK, HTTP_UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import ChannelByline from '@/components/ChannelByline.vue';
import SubscribeButton from '@/components/SubscribeButton.vue';
import { SESSION_CONTROLS } from '@/components/testing';
import { mountWithApiAndRouter } from '@/router/testing';

const CHANNEL_ID = channel().id;

/** The byline for the fixture channel, which the API answers with `answer`. */
const mountByline = async (answer: Answer): Promise<VueWrapper> => {
	const { wrapper } = await mountWithApiAndRouter({ [`/channels/${CHANNEL_ID}`]: [answer] }, () =>
		mount(ChannelByline, { props: { channelId: CHANNEL_ID }, global: { stubs: SESSION_CONTROLS } }),
	);
	return wrapper;
};

describe('channel byline', () => {
	it("shows the channel's avatar, name, handle and a way to subscribe", async () => {
		const wrapper = await mountByline([HTTP_OK, channel()]);

		expect(wrapper.get('.avatar').attributes()).toMatchObject({
			src: 'https://cdn.streamy.test/avatars/cold-water-club.webp',
			alt: '',
		});
		expect(wrapper.get('.name a').attributes('href')).toBe('/@coldwaterclub');
		expect(wrapper.get('.name').text()).toBe('Cold Water Club');
		expect(wrapper.get('.handle').text()).toBe('@coldwaterclub');
		expect(wrapper.getComponent(SubscribeButton).props()).toStrictEqual({ channelId: CHANNEL_ID });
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

describe('channel byline, handed its channel by a list', () => {
	it('follows the channel it is handed, as a row re-rendered with fresh data is, without looking it up', async () => {
		const { wrapper, sent } = await mountWithApiAndRouter({}, () =>
			mount(ChannelByline, {
				props: { channelId: CHANNEL_ID, channel: listedChannel() },
				global: { stubs: SESSION_CONTROLS },
			}),
		);
		await wrapper.setProps({ channel: { ...listedChannel(), title: 'Cold Water Club Daily' } });
		await flushPromises();

		expect(wrapper.get('.name').text()).toBe('Cold Water Club Daily');
		expect(sent()).toStrictEqual([]);
	});
});
