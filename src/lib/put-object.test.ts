import { describe, expect, it, vi } from 'vitest';

import { HTTP_FORBIDDEN, HTTP_OK } from '@/api/testing/http';
import { stubFetch } from '@/api/testing/stub-fetch';
import { later } from '@/composables/testing';
import { type ObjectTarget, uploadObject } from '@/lib/put-object';

const TARGET: ObjectTarget = {
	key: 'thumbnails/7a8b/custom.jpg',
	url: 'https://storage.test/thumbnails/7a8b/custom.jpg?signature=1',
	method: 'PUT',
	headers: { 'Content-Type': 'image/jpeg' },
};
const FILE = new Blob(['jpeg'], { type: 'image/jpeg' });

describe(uploadObject, () => {
	it('sends the file where the API said, as it said, and gives the key', async () => {
		const storage = stubFetch([HTTP_OK]);
		vi.stubGlobal('fetch', storage.fetch);

		await expect(uploadObject(async () => later(TARGET), FILE)).resolves.toBe(TARGET.key);
		const [sent] = storage.sentRequests();
		expect(sent).toMatchObject({ method: 'PUT', url: TARGET.url });
		expect(sent?.headers.get('Content-Type')).toBe('image/jpeg');
	});

	it('rejects a file storage turned away', async () => {
		vi.stubGlobal('fetch', stubFetch([HTTP_FORBIDDEN]).fetch);

		await expect(uploadObject(async () => later(TARGET), FILE)).rejects.toThrow(
			'Storage refused the file, with status 403.',
		);
	});
});
