import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { untilStopped } from '@/composables/testing';
import { putPart } from '@/lib/put-part';
import { RouteName } from '@/router/routes';
import { CREATED, mountUpload, startUpload, type Uploading, VIDEO_ID } from '@/views/studio-upload-testing';

vi.mock(import('@/lib/put-part'));

/** The upload page with an upload under way, its parts going until stopped. */
const uploading = async (): Promise<Uploading> => {
	const mounted = await mountUpload({ '/videos': [CREATED] });
	vi.mocked(putPart).mockImplementation(untilStopped);
	await startUpload(mounted.wrapper);
	return mounted;
};

/** The page with an upload under way, as the viewer follows a link away from it: the navigation waits on them. */
const leaveWhileUploading = async (): Promise<Uploading & { readonly leaving: Promise<unknown> }> => {
	const mounted = await uploading();
	const leaving = mounted.router.push('/private');
	await flushPromises();
	return { ...mounted, leaving };
};

/** Whether the browser would warn before the tab is reloaded or closed now. */
const warnsOnUnload = (): boolean => !globalThis.dispatchEvent(new Event('beforeunload', { cancelable: true }));

describe('upload page, leaving while uploading', () => {
	it.each([
		['keeps uploading', async (wrapper: VueWrapper): Promise<void> => wrapper.get('dialog .quiet').trigger('click')],
		['closes the question', async (wrapper: VueWrapper): Promise<void> => wrapper.get('dialog').trigger('close')],
	])('asks first, and stays when the viewer %s', async (_case, stay) => {
		const { wrapper, router, leaving } = await leaveWhileUploading();
		const asked = wrapper.get('dialog').attributes('open');
		await stay(wrapper);
		await leaving;

		expect(asked).toBeDefined();
		expect(router.currentRoute.value.name).toBe(RouteName.StudioUpload);
		expect(vi.mocked(putPart).mock.calls[0]?.[0].signal.aborted).toBe(false);
	});

	it('leaves when the viewer says so, stopping the parts and keeping the upload to carry on later', async () => {
		const { wrapper, router, leaving } = await leaveWhileUploading();
		await wrapper.get('dialog .leave').trigger('click');
		await leaving;

		expect(router.currentRoute.value.path).toBe('/private');
		expect(vi.mocked(putPart).mock.calls[0]?.[0].signal.aborted).toBe(true);
		expect(localStorage.getItem(`streamy.pending-upload.${VIDEO_ID}`)).not.toBeNull();
	});

	it('lets the viewer go without asking once nothing is going', async () => {
		const { wrapper, router } = await mountUpload({});
		await router.push('/private');

		expect(router.currentRoute.value.path).toBe('/private');
		expect(wrapper.find('dialog[open]').exists()).toBe(false);
	});

	it('has the browser warn before a reload or a closed tab only while uploading', async () => {
		const { wrapper } = await mountUpload({ '/videos': [CREATED] });
		const before = warnsOnUnload();
		vi.mocked(putPart).mockImplementation(untilStopped);
		await startUpload(wrapper);
		const during = warnsOnUnload();
		wrapper.unmount();

		expect([before, during, warnsOnUnload()]).toStrictEqual([false, true, false]);
	});
});
