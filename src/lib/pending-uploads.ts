import { z } from 'zod';

/**
 * An upload started on this device, kept so it can be carried on after a reload: its session, and enough of the file to
 * know it again when it is chosen once more (a browser cannot keep the file itself).
 */
const pendingUploadSchema = z.object({
	uploadId: z.string(),
	name: z.string(),
	size: z.number(),
	lastModified: z.number(),
});

export type PendingUpload = z.infer<typeof pendingUploadSchema>;

const keyFor = (videoId: string): string => `streamy.pending-upload.${videoId}`;

/** The upload of video `videoId` this device started and has not finished, if any. */
export const pendingUpload = (videoId: string): PendingUpload | undefined => {
	try {
		const kept: unknown = JSON.parse(localStorage.getItem(keyFor(videoId)) ?? 'null');
		const parsed = pendingUploadSchema.safeParse(kept);
		return parsed.success ? parsed.data : undefined;
	} catch {
		return undefined;
	}
};

/** Keeps the upload of video `videoId` of `file`, under session `uploadId`, until it finishes. */
export const keepPendingUpload = (videoId: string, uploadId: string, file: Readonly<File>): void => {
	const pending: PendingUpload = { uploadId, name: file.name, size: file.size, lastModified: file.lastModified };
	try {
		localStorage.setItem(keyFor(videoId), JSON.stringify(pending));
	} catch {
		// Without local storage, an upload cannot be carried on after a reload; it still goes on now.
	}
};

/** Forgets the upload of video `videoId`, finished or abandoned. */
export const forgetPendingUpload = (videoId: string): void => {
	try {
		localStorage.removeItem(keyFor(videoId));
	} catch {
		// Nothing was kept there to forget.
	}
};

/** Whether `file` is the file `pending` was an upload of. */
export const isSameFile = (pending: PendingUpload, file: Readonly<File>): boolean =>
	pending.name === file.name && pending.size === file.size && pending.lastModified === file.lastModified;
