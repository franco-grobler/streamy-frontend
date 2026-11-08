import { isConflict } from '@/api/api-error';
import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { uploadObject } from '@/lib/put-object';

/** The API's limit on a caption track: 1 MiB. */
const MAX_BYTES = 1_048_576;

/** A file that cannot be a caption track. */
class NotACaptionFileError extends Error {
	public constructor() {
		super('A caption track is a WebVTT file (.vtt) of at most 1 MB.');
		this.name = 'NotACaptionFileError';
	}
}

/** Where a caption track goes: the video, and the language it is in. */
export interface CaptionTrackOf {
	readonly videoId: string;
	readonly language: string;
}

/**
 * Sends `file` to storage as the `language` track of the video, and gives the key it went to, for createCaption or
 * replaceCaption to take.
 */
export const sendCaptionFile = async (
	api: StreamyApi,
	{ videoId, language }: CaptionTrackOf,
	file: Readonly<File>,
): Promise<string> => {
	if (!/\.vtt$/iu.test(file.name) || file.size > MAX_BYTES) {
		throw new NotACaptionFileError();
	}
	return uploadObject(
		async () => api.video.createCaptionUpload(videoId, { language, contentType: 'text/vtt', sizeBytes: file.size }),
		file,
	);
};

/**
 * Why a caption track could not be sent, in the viewer's words: what is wrong with its file, or that its language has a
 * track already; anything else as `otherwise` puts it.
 */
export const captionProblem = (error: unknown, otherwise: (error: unknown) => string): string => {
	if (error instanceof NotACaptionFileError) {
		return error.message;
	}
	return isConflict(error) ? 'There is already a track in that language. Replace it instead.' : otherwise(error);
};
