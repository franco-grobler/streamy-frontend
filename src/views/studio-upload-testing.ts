import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { vi } from 'vitest';
import { RouterView } from 'vue-router';

import { HTTP_CREATED, HTTP_OK } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { submitForm } from '@/components/testing';
import { putPart } from '@/lib/put-part';
import type { Routed } from '@/router/testing';
import { sessionAt } from '@/session/testing';

/*
 * The upload page's fixtures, for its tests: a test file using them mocks `@/lib/put-part`, which `mountUpload` sets to
 * take every part.
 */

/** The upload page mounted, and the router it is on, to leave it by. */
export interface Uploading extends MountedWithApi, Routed {}

export const VIDEO_ID = '9a0b1c2d-3e4f-4a5b-8c6d-000000000009';
export const UPLOAD_ID = '5d6e7f80-9a1b-4c2d-8e3f-405162738495';
export const UPLOAD_PATH = `/uploads/${UPLOAD_ID}`;
export const CATEGORY_ID = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
export const FILE = new File(['0123456789ab'], 'Night swim.mp4', { type: 'video/mp4', lastModified: 1 });
const AT = '2026-11-03T10:00:00Z';

export const partUrl = (partNumber: number): object => ({
	partNumber,
	url: `https://storage.test/upload/part-${String(partNumber)}`,
	expiresAt: '2099-01-01T00:00:00Z',
});

/** How many parts FILE goes in, five bytes each: 5, 5 and 2. */
const PART_COUNT = 3;
const PART_NUMBERS = Array.from({ length: PART_COUNT }, (_part, index) => index + 1);

/** The upload session, open, its parts five bytes each, with `received` landed already. */
export const session = (received: readonly number[] = [], state = 'open'): object => ({
	id: UPLOAD_ID,
	createdAt: AT,
	updatedAt: AT,
	videoId: VIDEO_ID,
	status: state,
	sizeBytes: 12,
	partSizeBytes: 5,
	expiresAt: '2099-01-01T00:00:00Z',
	parts: PART_NUMBERS.map((partNumber) => partUrl(partNumber)),
	receivedParts: received.map((partNumber) => ({ partNumber, etag: `etag-${String(partNumber)}` })),
});

/** An open upload session that lays out no parts: every URL is asked for, and its size is the file's own. */
export const BARE_SESSION = {
	id: UPLOAD_ID,
	createdAt: AT,
	updatedAt: AT,
	videoId: VIDEO_ID,
	status: 'open',
	sizeBytes: 12,
	expiresAt: '2099-01-01T00:00:00Z',
};

export const DRAFT = {
	id: VIDEO_ID,
	createdAt: AT,
	updatedAt: AT,
	channelId: '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f',
	title: 'Night swim',
	status: 'uploading',
	visibility: 'private',
};
export const CREATED: Answer = [HTTP_CREATED, { video: DRAFT, upload: session() }];
export const COMPLETED: Answer = [
	HTTP_OK,
	{ video: { ...DRAFT, status: 'uploaded' }, upload: session(PART_NUMBERS, 'completed') },
];
const CATEGORIES: Answer = [HTTP_OK, { items: [{ id: CATEGORY_ID, name: 'Sport', slug: 'sport' }] }];

/** Storage that takes every part, giving it `etag-<n>`. */
export const storing = async ({ url, body, onProgress }: Parameters<typeof putPart>[0]): Promise<string> => {
	onProgress(body.size);
	// A tick later, as the network answers.
	await Promise.resolve();
	return `etag-${url.slice(-1)}`;
};

/** Storage that takes every part but the second, which it never reaches. */
export const offlineForPartTwo: typeof putPart = async (part) =>
	part.url.endsWith('2') ? Promise.reject(new TypeError('offline')) : storing(part);

/**
 * The upload page as the router shows it to someone signed in, `resume`ing a video when given, with the API answering
 * from `routes`; and the router, to leave it by (to the studio too, which needs the session).
 */
export const mountUpload = async (routes: Routes, resume?: string): Promise<Uploading> => {
	vi.mocked(putPart).mockReset().mockImplementation(storing);
	const { router, plugins } = await sessionAt(
		resume === undefined ? '/studio/upload' : `/studio/upload?resume=${resume}`,
		true,
	);
	const mounted = await mountWithApi({ '/categories': [CATEGORIES], ...routes }, () =>
		mount(RouterView, { global: { plugins: [...plugins] } }),
	);
	return { ...mounted, router };
};

/** Chooses `files` in the file field `selector`, as a viewer picking them would. */
export const choose = async (wrapper: VueWrapper, selector: string, ...files: readonly File[]): Promise<void> => {
	const field = wrapper.get<HTMLInputElement>(selector);
	Object.defineProperty(field.element, 'files', {
		configurable: true,
		value: { length: files.length, item: (index: number): File | undefined => files[index] },
	});
	await field.trigger('change');
	await flushPromises();
};

/** Chooses `file`, and uploads it with the details the form suggests. */
export const startUpload = async (wrapper: VueWrapper, file: Readonly<File> = FILE): Promise<void> => {
	await choose(wrapper, 'input[type="file"]', file);
	await submitForm(wrapper);
};

/** Everything the page says. */
export const said = (wrapper: VueWrapper): string => wrapper.get('main, section').text();
