import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { video } from '@/api/testing/fixtures';
import SaveTargets from '@/components/SaveTargets.vue';
import SaveVideo from '@/components/SaveVideo.vue';
import { routerAt } from '@/router/testing';
import { createSessionPlugin } from '@/session/plugin';
import { testSession } from '@/session/testing';

const VIDEO_ID = video().id;
const WATCH_PATH = `/watch/${VIDEO_ID}`;

/** The Save control on the watch page, signed in or out; the dialog's list has its own tests. */
const mountSave = async (signedIn: boolean): Promise<VueWrapper> => {
	const { session } = await testSession(signedIn);
	const router = await routerAt(WATCH_PATH, session);
	return mount(SaveVideo, {
		props: { videoId: VIDEO_ID },
		global: { plugins: [router, createSessionPlugin(session)], stubs: { SaveTargets: true } },
		attachTo: document.body,
	});
};

describe('save video', () => {
	it('asks a signed-out viewer to sign in, and to come back to the video', async () => {
		const wrapper = await mountSave(false);
		const link = wrapper.get('a');

		expect(link.text()).toBe('Save');
		expect(link.attributes('href')).toBe(`/sign-in?next=${WATCH_PATH}`);
	});

	it('opens a dialog of where to save the video, starting at its heading', async () => {
		const wrapper = await mountSave(true);
		expect(wrapper.findComponent(SaveTargets).exists()).toBe(false);

		await wrapper.get('button[aria-haspopup="dialog"]').trigger('click');
		expect(wrapper.get<HTMLDialogElement>('dialog').element.open).toBe(true);
		expect(document.activeElement).toBe(wrapper.get('dialog h2').element);
		expect(wrapper.getComponent(SaveTargets).props()).toStrictEqual({ videoId: VIDEO_ID });
	});

	// Escape closes a modal dialog in the browser itself, which then says so with a close event.
	it.each([
		['with Done', 'button.done', 'click'],
		['with Escape', 'dialog', 'close'],
	] as const)('closes the dialog %s, and lets its list go', async (_case, closer, event) => {
		const wrapper = await mountSave(true);
		await wrapper.get('button[aria-haspopup="dialog"]').trigger('click');
		await wrapper.get(closer).trigger(event);

		expect(wrapper.get<HTMLDialogElement>('dialog').element.open).toBe(false);
		expect(wrapper.findComponent(SaveTargets).exists()).toBe(false);
	});
});
