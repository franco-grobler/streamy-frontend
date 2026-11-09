import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { HTTP_CREATED, HTTP_FORBIDDEN, HTTP_NO_CONTENT, HTTP_OK, HTTP_UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import { choose, pressButton, tryAgain } from '@/components/testing';
import { fakeTimeouts, untilStopped } from '@/composables/testing';
import { keepPendingUpload } from '@/lib/pending-uploads';
import { putPart } from '@/lib/put-part';
import { formProblem } from '@/session/testing';
import {
	BARE_SESSION,
	CATEGORY_ID,
	COMPLETED,
	CREATED,
	DRAFT,
	FILE,
	mountUpload,
	offlineForPartTwo,
	partUrl,
	said,
	session,
	startUpload,
	storing,
	UPLOAD_ID,
	UPLOAD_PATH,
	VIDEO_ID,
} from '@/views/studio-upload-testing';

vi.mock(import('@/lib/put-part'));

/**
 * Starts the upload, and lets each part's tries run their course: a part is tried a few times, waiting longer each
 * time.
 */
const startAndRetry = async (wrapper: VueWrapper): Promise<void> => {
	fakeTimeouts();
	await startUpload(wrapper);
	await vi.runAllTimersAsync();
};

describe('upload page', () => {
	it('creates the draft from the file and its details, sends its parts, and completes it', async () => {
		const { wrapper, sentBodies } = await mountUpload({
			'/videos': [CREATED],
			[`${UPLOAD_PATH}/complete`]: [COMPLETED],
		});
		await choose(wrapper, 'input[type="file"]', FILE);
		expect(wrapper.get<HTMLInputElement>('input[name="title"]').element.value).toBe('Night swim');
		await wrapper.get('select').setValue(CATEGORY_ID);
		await wrapper.get('form').trigger('submit');
		await flushPromises();

		await expect(sentBodies()).resolves.toStrictEqual([
			{
				title: 'Night swim',
				filename: 'Night swim.mp4',
				sizeBytes: 12,
				contentType: 'video/mp4',
				categoryId: CATEGORY_ID,
				ageRestricted: false,
			},
			{ parts: [1, 2, 3].map((partNumber) => ({ partNumber, etag: `etag-${String(partNumber)}` })) },
		]);
		expect(said(wrapper)).toContain("Uploaded. It's being processed");
		expect(localStorage.getItem(`streamy.pending-upload.${VIDEO_ID}`)).toBeNull();
	});
});

describe('upload page, making the draft', () => {
	it('says when the draft could not be made, leaving a type the browser does not know to the API', async () => {
		const { wrapper, sentBodies } = await mountUpload({ '/videos': [[HTTP_UNAVAILABLE, { message: 'Down.' }]] });
		await startUpload(wrapper, new File(['x'], 'clip.mkv'));

		await expect(sentBodies()).resolves.toStrictEqual([
			{ title: 'clip', filename: 'clip.mkv', sizeBytes: 1, ageRestricted: false },
		]);
		expect(wrapper.get('[role="alert"]').text()).toBe('The video could not be created. Try again in a moment.');
	});

	it('asks for every URL, and sends the file whole, when the session lays out nothing', async () => {
		const { wrapper } = await mountUpload({
			'/videos': [[HTTP_CREATED, { video: DRAFT, upload: BARE_SESSION }]],
			[`${UPLOAD_PATH}/parts`]: [[HTTP_OK, { parts: [partUrl(1)] }]],
			[`${UPLOAD_PATH}/complete`]: [COMPLETED],
		});
		await startUpload(wrapper);

		expect(putPart).toHaveBeenCalledOnce();
		expect(vi.mocked(putPart).mock.lastCall?.[0].body.size).toBe(12);
		expect(said(wrapper)).toContain('Uploaded.');
	});

	it('sends nothing until a file is chosen, and keeps a typed title', async () => {
		const { wrapper, sentRequests } = await mountUpload({});
		await wrapper.get('input[name="title"]').setValue('My own title');
		await choose(wrapper, 'input[type="file"]');
		await wrapper.get('form').trigger('submit');
		await choose(wrapper, 'input[type="file"]', FILE);

		expect(sentRequests().map((request) => new URL(request.url).pathname)).toStrictEqual(['/categories']);
		expect(wrapper.get<HTMLInputElement>('input[name="title"]').element.value).toBe('My own title');
	});
});

describe('upload page, age restriction', () => {
	it('makes a draft that is not age-restricted unless asked, and one that is when ticked', async () => {
		const { wrapper, sentBodies } = await mountUpload({ '/videos': [CREATED] });
		expect(wrapper.get<HTMLInputElement>('input[name="ageRestricted"]').element.checked).toBe(false);
		await wrapper.get('input[name="ageRestricted"]').setValue(true);
		await startUpload(wrapper);

		await expect(sentBodies()).resolves.toContainEqual(expect.objectContaining({ ageRestricted: true }));
	});

	it('says what an age-restricted video is, beside the box', async () => {
		const { wrapper } = await mountUpload({});
		expect(wrapper.get('label.check').text()).toContain('Hidden from signed-in viewers who have restricted mode on');
	});
});

describe('upload page, pressing Upload', () => {
	it('creates one draft, however often Upload is pressed while it is being created', async () => {
		const { wrapper, sentRequests } = await mountUpload({ '/videos': [CREATED] });
		vi.mocked(putPart).mockImplementation(untilStopped);
		await choose(wrapper, 'input[type="file"]', FILE);
		await wrapper.get('form').trigger('submit');
		const button = wrapper.get('button[type="submit"]');
		const busy = [button.text(), button.attributes('aria-disabled')];
		await wrapper.get('form').trigger('submit');
		await flushPromises();

		expect(busy).toStrictEqual(['Uploading…', 'true']);
		expect(sentRequests().filter((request) => request.method === 'POST')).toHaveLength(1);
	});

	it('asks for a title, without asking the API, when it is nothing but spaces', async () => {
		const { wrapper, sentRequests } = await mountUpload({});
		await choose(wrapper, 'input[type="file"]', FILE);
		await wrapper.get('input[name="title"]').setValue('   ');
		await wrapper.get('form').trigger('submit');
		await flushPromises();

		expect([wrapper.get('.field-error').text(), formProblem(wrapper)]).toStrictEqual([
			'Enter a title.',
			'Some details need changing.',
		]);
		expect(sentRequests()).toHaveLength(1);
	});
});

describe('upload page, when an upload stops', () => {
	it('says when storage hides the ETag each part needs', async () => {
		const renewed: Answer = [HTTP_OK, { parts: [1, 2, 3].map((partNumber) => partUrl(partNumber)) }];
		const { wrapper } = await mountUpload({
			'/videos': [CREATED],
			[`${UPLOAD_PATH}/parts`]: [renewed, renewed, renewed],
		});
		vi.mocked(putPart).mockRejectedValue(new Error('Storage must expose the ETag header to this site.'));
		await startAndRetry(wrapper);

		expect(wrapper.get('[role="alert"]').text()).toContain('Storage must expose the ETag header to this site.');
	});

	it('says so, and sends only what did not land on "Try again"', async () => {
		const { wrapper } = await mountUpload({
			'/videos': [CREATED],
			[`${UPLOAD_PATH}/parts`]: [[HTTP_OK, { parts: [partUrl(2)] }]],
			[UPLOAD_PATH]: [[HTTP_OK, session([1, 3])]],
			[`${UPLOAD_PATH}/complete`]: [COMPLETED],
		});
		vi.mocked(putPart).mockImplementation(offlineForPartTwo);
		await startAndRetry(wrapper);
		expect(wrapper.get('[role="alert"]').text()).toContain('The upload stopped.');

		vi.mocked(putPart).mockImplementation(storing);
		await tryAgain(wrapper);
		expect(said(wrapper)).toContain('Uploaded.');
	});

	it('cancels, abandoning the session and keeping the draft', async () => {
		const { wrapper, sentRequests } = await mountUpload({ '/videos': [CREATED], [UPLOAD_PATH]: [[HTTP_NO_CONTENT]] });
		vi.mocked(putPart).mockImplementation(untilStopped);
		await startUpload(wrapper);
		await pressButton(wrapper, 'Cancel upload');

		expect(sentRequests().map((request) => `${request.method} ${new URL(request.url).pathname}`)).toContain(
			`DELETE ${UPLOAD_PATH}`,
		);
		expect(said(wrapper)).toContain('Upload cancelled. The draft stays in your studio.');
	});
});

describe('upload page, refused by Streamy', () => {
	it('says so, and stays on the page to try again, when Streamy refuses the draft', async () => {
		const { wrapper, router } = await mountUpload({ '/videos': [[HTTP_FORBIDDEN, { message: 'No channel.' }]] });
		await startUpload(wrapper);

		expect(wrapper.get('[role="alert"]').text()).toBe('The video could not be created. Try again in a moment.');
		expect(router.currentRoute.value.fullPath).toBe('/studio/upload');
		expect(wrapper.find('form').exists()).toBe(true);
	});

	it('stops, sending no part, and stays on the page when Streamy refuses the upload its parts', async () => {
		const { wrapper, router } = await mountUpload({
			'/videos': [[HTTP_CREATED, { video: DRAFT, upload: BARE_SESSION }]],
			[`${UPLOAD_PATH}/parts`]: [[HTTP_FORBIDDEN, { message: 'Not yours.' }]],
		});
		await startUpload(wrapper);

		expect(wrapper.get('[role="alert"]').text()).toContain('The upload stopped.');
		expect(putPart).not.toHaveBeenCalled();
		expect(router.currentRoute.value.fullPath).toBe('/studio/upload');
	});
});

/** Notes on this device that FILE's upload, as video VIDEO_ID, was started and not finished. */
const keepPending = (): void => {
	keepPendingUpload(VIDEO_ID, UPLOAD_ID, FILE);
};

describe('upload page, carrying on an upload', () => {
	it('asks for the same file again, and sends only the parts that did not land', async () => {
		keepPending();
		const { wrapper } = await mountUpload(
			{ [UPLOAD_PATH]: [[HTTP_OK, session([1])]], [`${UPLOAD_PATH}/complete`]: [COMPLETED] },
			VIDEO_ID,
		);
		expect(said(wrapper)).toContain('Choose Night swim.mp4 again to carry on uploading it.');

		await choose(wrapper, 'input[type="file"]');
		await choose(wrapper, 'input[type="file"]', FILE);
		expect(putPart).toHaveBeenCalledTimes(2);
		expect(said(wrapper)).toContain('Uploaded.');
	});

	it.each([
		[
			'another file',
			{ file: new File(['x'], 'Other.mp4'), routes: {} },
			'Choose Night swim.mp4, the file this upload started with.',
		],
		[
			'an expired upload',
			{ file: FILE, routes: { [UPLOAD_PATH]: [[HTTP_OK, session([], 'expired')]] } },
			'This upload has expired. Delete the draft in the studio, and upload the video again.',
		],
		[
			'a session it cannot read',
			{ file: FILE, routes: {} },
			'The upload stopped. Check your connection and try again.',
		],
	] as const)('says why it cannot carry on with %s', async (_case, { file, routes }, message) => {
		keepPending();
		const { wrapper } = await mountUpload(routes, VIDEO_ID);
		await choose(wrapper, 'input[type="file"]', file);
		expect(wrapper.get('[role="alert"]').text()).toBe(message);
	});

	it('says when this browser has no unfinished upload of the video', async () => {
		localStorage.clear();
		const { wrapper } = await mountUpload({}, VIDEO_ID);
		expect(said(wrapper)).toContain('This browser has no unfinished upload of that video.');
		expect(wrapper.find('input[type="file"]').exists()).toBe(false);
	});
});
