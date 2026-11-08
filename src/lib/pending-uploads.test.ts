import { describe, expect, it, vi } from 'vitest';

import { forgetPendingUpload, isSameFile, keepPendingUpload, pendingUpload } from '@/lib/pending-uploads';

const VIDEO_ID = '9a0b1c2d-3e4f-4a5b-8c6d-000000000009';
const UPLOAD_ID = '5d6e7f80-9a1b-4c2d-8e3f-405162738495';
const FILE = new File(['0123456789'], 'clip.mp4', { lastModified: 7 });

describe('pending uploads', () => {
	it('keeps an upload and its file until it is forgotten', () => {
		keepPendingUpload(VIDEO_ID, UPLOAD_ID, FILE);
		expect(pendingUpload(VIDEO_ID)).toStrictEqual({ uploadId: UPLOAD_ID, name: 'clip.mp4', size: 10, lastModified: 7 });

		forgetPendingUpload(VIDEO_ID);
		expect(pendingUpload(VIDEO_ID)).toBeUndefined();
	});

	it.each([
		['something else', '{"uploadId":3}'],
		['something unreadable', '{'],
	])('has nothing pending when %s is kept', (_case, kept) => {
		localStorage.setItem(`streamy.pending-upload.${VIDEO_ID}`, kept);
		expect(pendingUpload(VIDEO_ID)).toBeUndefined();
	});

	it('gets by when local storage is refused', () => {
		localStorage.clear();
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('Refused.', 'SecurityError');
		});
		vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
			throw new DOMException('Refused.', 'SecurityError');
		});

		keepPendingUpload(VIDEO_ID, UPLOAD_ID, FILE);
		forgetPendingUpload(VIDEO_ID);
		expect(pendingUpload(VIDEO_ID)).toBeUndefined();
	});

	it.each([
		['the same file', FILE, true],
		['a file of another name', new File(['0123456789'], 'other.mp4', { lastModified: 7 }), false],
		['a file of another size', new File(['0'], 'clip.mp4', { lastModified: 7 }), false],
		['a file changed since', new File(['0123456789'], 'clip.mp4', { lastModified: 8 }), false],
	])('knows %s again', (_case, file, same) => {
		expect(isSameFile({ uploadId: UPLOAD_ID, name: 'clip.mp4', size: 10, lastModified: 7 }, file)).toBe(same);
	});
});
