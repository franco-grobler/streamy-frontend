import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, type MockInstance, vi } from 'vitest';
import type { Router } from 'vue-router';

import { channel } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { stubApi } from '@/api/testing/stub-api';
import type { Answer } from '@/api/testing/stub-fetch';
import { failureHeading, tryAgain } from '@/components/testing';
import { routerAt } from '@/router/testing';
import ChannelByIdView from '@/views/ChannelByIdView.vue';

const ID = channel().id;

interface Visit {
	readonly wrapper: VueWrapper;
	readonly router: Router;
	readonly replace: MockInstance<Router['replace']>;
	readonly sentRequests: () => readonly Request[];
}

/** The view at `/channel/<id>` as it first renders, with the API answering the channel with `answers` in turn. */
const visit = async (...answers: readonly Answer[]): Promise<Visit> => {
	const router = await routerAt(`/channel/${ID}`);
	const replace = vi.spyOn(router, 'replace');
	const { plugin, sentRequests } = stubApi({ [`/channels/${ID}`]: answers });
	const wrapper = mount(ChannelByIdView, { props: { id: ID }, global: { plugins: [router, plugin] } });
	return { wrapper, router, replace, sentRequests };
};

describe('channel by id', () => {
	it('says it is loading while it looks the channel up', async () => {
		const { wrapper } = await visit([HTTP_OK, channel()]);
		expect(wrapper.get('[role="status"]').text()).toBe('Loading the channel…');
	});

	it("moves to the channel's handle, in place of the id in the history", async () => {
		// The channel's page is loaded lazily: loaded first, the move does not wait on a cold load of it.
		await import('@/views/ChannelView.vue');
		const { router, replace } = await visit([HTTP_OK, channel()]);

		await vi.waitFor(() => {
			expect(router.currentRoute.value.fullPath).toBe('/@coldwaterclub');
		});
		expect(replace).toHaveBeenCalledOnce();
	});

	it('says a channel that is gone is not available', async () => {
		const { wrapper } = await visit([HTTP_NOT_FOUND, { message: 'No such channel.' }]);
		await flushPromises();
		expect(wrapper.get('h1').text()).toBe("This channel isn't available");
		expect(wrapper.get('h1 + p').text()).toBe('It may have been removed.');
	});

	it('reports any other failure, and looks again on "Try again"', async () => {
		const { wrapper, sentRequests } = await visit(UNAVAILABLE, [HTTP_OK, channel()]);
		await flushPromises();
		expect(failureHeading(wrapper)).toBe('The channel could not be loaded');

		await tryAgain(wrapper);
		expect(sentRequests()).toHaveLength(2);
	});
});
