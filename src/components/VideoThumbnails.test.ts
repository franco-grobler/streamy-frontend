import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { HTTP_CREATED, HTTP_FORBIDDEN, HTTP_OK, listing, UNAVAILABLE } from '@/api/testing/http';
import type { MountedWithApi } from '@/api/testing/mount-with-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { chooseAndSend, mountWithStorage, pressButton, submitForm, tryAgain } from '@/components/testing';
import VideoThumbnails from '@/components/VideoThumbnails.vue';
import { RouteName } from '@/router/routes';
import { formProblem, mountWithSession } from '@/session/testing';

const VIDEO_ID = '7a8b9c0d-1e2f-4a3b-8c4d-000000000001';
const LIST_PATH = `/videos/${VIDEO_ID}/thumbnails`;
const THUMBNAIL_PATH = `/videos/${VIDEO_ID}/thumbnail`;
const AT = '2026-11-03T10:00:00Z';
const KEY = `thumbnails/${VIDEO_ID}/custom.jpg`;
const JPEG = new File(['jpeg'], 'cover.jpg', { type: 'image/jpeg' });

const thumbnail = (kind: 'generated' | 'uploaded', selected: boolean): object => ({
	id: `5e6f7a8b-9c0d-4e1f-8a2b-00000000000${kind === 'generated' ? '1' : '2'}`,
	createdAt: AT,
	updatedAt: AT,
	kind,
	url: `https://cdn.streamy.test/${kind}.jpg`,
	selected,
});
const GENERATED = listing(thumbnail('generated', true));
const UPLOADED = listing(thumbnail('generated', false), thumbnail('uploaded', true));
const TARGET: Answer = [
	HTTP_CREATED,
	{
		key: KEY,
		url: `https://storage.test/${KEY}`,
		method: 'PUT',
		headers: { 'Content-Type': 'image/jpeg' },
		expiresAt: AT,
	},
];

/** The API taking an image as the thumbnail: where to send it, then making it the one shown. */
const changing = (): Routes => ({
	[`${LIST_PATH}/uploads`]: [TARGET],
	[THUMBNAIL_PATH]: [[HTTP_OK, thumbnail('uploaded', true)]],
});

/** Chooses `file` as the thumbnail, and sends it. */
const useImage = async (wrapper: VueWrapper, file: Readonly<File>): Promise<void> =>
	chooseAndSend(wrapper, 'input[type="file"]', file);

const shownUrl = (wrapper: VueWrapper): string | undefined => wrapper.find('img').attributes('src');

/** Whether the section said the thumbnails could not be loaded, and the one shown once "Try again" loaded them. */
const afterRetry = async (wrapper: VueWrapper): Promise<readonly [boolean, string | undefined]> => {
	const failed = wrapper.get('[role="alert"]').text().includes('The thumbnail could not be loaded.');
	await tryAgain(wrapper);
	return [failed, shownUrl(wrapper)];
};

/**
 * The thumbnail section, the API listing the video's thumbnails as `listed` says in turn and answering the rest from
 * `more`, and storage taking whatever is sent.
 */
const mountSection = async (listed: readonly Answer[], more: Routes = {}): Promise<MountedWithApi> =>
	mountWithStorage({ [LIST_PATH]: listed, ...more }, () => mount(VideoThumbnails, { props: { videoId: VIDEO_ID } }));

describe('video thumbnails', () => {
	it('shows the thumbnail made from the video, with nothing to go back to', async () => {
		const { wrapper } = await mountSection([GENERATED]);

		expect(shownUrl(wrapper)).toBe('https://cdn.streamy.test/generated.jpg');
		expect(wrapper.find('button.quiet').exists()).toBe(false);
	});

	it('says when there is none yet', async () => {
		const { wrapper } = await mountSection([listing()]);

		expect(wrapper.text()).toContain('No thumbnail yet');
	});

	it('says when they could not be loaded, and tries again', async () => {
		const { wrapper } = await mountSection([UNAVAILABLE, GENERATED]);

		await expect(afterRetry(wrapper)).resolves.toStrictEqual([true, 'https://cdn.streamy.test/generated.jpg']);
	});
});

describe('video thumbnails, changing it', () => {
	it('sends a chosen image to storage, makes it the thumbnail, and lets go of it', async () => {
		const { wrapper, sentBodies, sentRequests } = await mountSection([GENERATED, UPLOADED], changing());
		await useImage(wrapper, JPEG);

		await expect(sentBodies()).resolves.toStrictEqual([
			{ contentType: 'image/jpeg', sizeBytes: JPEG.size },
			{ objectKey: KEY },
		]);
		expect(vi.mocked(fetch)).toHaveBeenCalledOnce();
		expect(shownUrl(wrapper)).toBe('https://cdn.streamy.test/uploaded.jpg');
		expect(wrapper.text()).toContain('Thumbnail changed.');
		// Sending again sends nothing: the field no longer holds the image.
		const sent = sentRequests().length;
		await submitForm(wrapper);
		expect(sentRequests()).toHaveLength(sent);
	});

	it.each([
		['an image that is not a JPEG', new File(['png'], 'cover.png', { type: 'image/png' })],
		['an image over 2 MB', new File([new Uint8Array(2_097_153)], 'huge.jpg', { type: 'image/jpeg' })],
	])('turns down %s, sending nothing', async (_case, file) => {
		const { wrapper, sentRequests } = await mountSection([GENERATED]);
		await useImage(wrapper, file);

		expect(formProblem(wrapper)).toBe('A thumbnail is a JPEG image of at most 2 MB.');
		expect(sentRequests()).toHaveLength(1);
	});

	it('sends nothing until an image is chosen', async () => {
		const { wrapper, sentRequests } = await mountSection([GENERATED]);
		await submitForm(wrapper);

		expect(sentRequests()).toHaveLength(1);
	});
});

describe('video thumbnails, once it has changed', () => {
	it('says it changed even when the thumbnails cannot be loaded again, which can be tried again', async () => {
		const { wrapper } = await mountSection([GENERATED, UNAVAILABLE, UPLOADED], changing());
		await useImage(wrapper, JPEG);

		expect(wrapper.text()).toContain('Thumbnail changed.');
		expect(wrapper.find('form [role="alert"]').exists()).toBe(false);
		await expect(afterRetry(wrapper)).resolves.toStrictEqual([true, 'https://cdn.streamy.test/uploaded.jpg']);
	});
});

describe('video thumbnails, when it goes wrong or back', () => {
	it('says when the image could not be used, and why', async () => {
		const { wrapper } = await mountSection([GENERATED], { [`${LIST_PATH}/uploads`]: [UNAVAILABLE] });
		await useImage(wrapper, JPEG);

		expect(formProblem(wrapper)).toBe('The thumbnail could not be changed. Try again in a moment.');
	});

	it('takes the viewer back to the studio, to say which channel is theirs, when the video is not', async () => {
		const refused: Routes = { [LIST_PATH]: [GENERATED], [`${LIST_PATH}/uploads`]: [[HTTP_FORBIDDEN, {}]] };
		const { wrapper, router } = await mountWithSession(refused, { path: '/' }, () =>
			mount(VideoThumbnails, { props: { videoId: VIDEO_ID } }),
		);
		const replace = vi.spyOn(router, 'replace');
		await useImage(wrapper, JPEG);

		expect(replace.mock.lastCall).toStrictEqual([{ name: RouteName.Studio }]);
	});

	it('goes back to the thumbnail made from the video', async () => {
		const { wrapper, sentRequests } = await mountSection([UPLOADED, GENERATED], {
			[THUMBNAIL_PATH]: [[HTTP_OK, thumbnail('generated', true)]],
		});
		await pressButton(wrapper, 'Use a thumbnail made from the video instead');

		expect(sentRequests().map((request) => request.method)).toContain('DELETE');
		expect(shownUrl(wrapper)).toBe('https://cdn.streamy.test/generated.jpg');
		expect(wrapper.text()).toContain('Back to the thumbnail made from the video.');
	});

	it('says when it could not go back', async () => {
		const { wrapper } = await mountSection([UPLOADED], { [THUMBNAIL_PATH]: [UNAVAILABLE] });
		await pressButton(wrapper, 'Use a thumbnail made from the video instead');

		expect(wrapper.get('.notice [role="alert"]').text()).toBe(
			'The thumbnail could not be changed. Try again in a moment.',
		);
	});
});
