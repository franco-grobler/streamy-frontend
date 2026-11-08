import { HTTP_LAST_SUCCESS, HTTP_OK } from '@/api/http-status';
import { onAbortWhile } from '@/lib/abort-while';
import type { PutPart } from '@/lib/multipart-upload';
import { PartRefusedError } from '@/lib/part-refused-error';

/**
 * Sends a part with XMLHttpRequest, which reports how much of an upload has gone, as fetch does not. Storage must
 * expose the ETag header to this site (CORS): without it, the part cannot be named when the upload is completed. The
 * part listens to `signal` only while it is under way: an upload of many parts shares one signal.
 */
export const putPart: PutPart = async ({ url, body, onProgress, signal }) => {
	const { promise, resolve, reject } = Promise.withResolvers<string>();
	const request = new XMLHttpRequest();
	request.open('PUT', url);
	request.upload.addEventListener('progress', (event: { readonly loaded: number }) => {
		onProgress(event.loaded);
	});
	request.addEventListener('load', () => {
		const etag = request.getResponseHeader('ETag');
		if (request.status < HTTP_OK || request.status > HTTP_LAST_SUCCESS) {
			reject(new PartRefusedError(request.status));
		} else if (etag === null) {
			reject(new Error('Storage did not say the part’s ETag: it must expose the ETag header to this site.'));
		} else {
			resolve(etag);
		}
	});
	request.addEventListener('error', () => {
		reject(new TypeError('The part could not be sent.'));
	});
	request.addEventListener('abort', () => {
		reject(signal.reason);
	});
	void onAbortWhile(signal, promise, () => {
		request.abort();
	});
	request.send(body);
	return promise;
};
