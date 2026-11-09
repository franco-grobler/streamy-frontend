import { onScopeDispose, type Ref, shallowRef } from 'vue';

import type { StreamyApi } from '@/api/domains/streamy-api.gen';
import { useApi } from '@/api/plugin';
import { type OwnerOnly, useOwnerOnly } from '@/composables/use-owner-only';
import { type LandedPart, type PartUrl, uploadFile } from '@/lib/multipart-upload';
import type { NotYoursError } from '@/lib/not-yours-error';
import { forgetPendingUpload, isSameFile, keepPendingUpload, type PendingUpload } from '@/lib/pending-uploads';
import { putPart } from '@/lib/put-part';

/** Where an upload is: its file being chosen, its draft being created, going, done, stopped by a failure, or cancelled. */
type UploadStatus = 'choosing' | 'creating' | 'uploading' | 'done' | 'failed' | 'cancelled';

/** A new video's details, and the file to upload as it. */
export interface NewUpload {
	readonly file: Readonly<File>;
	readonly title: string;
	readonly categoryId?: string | undefined;
	/** Whether it is marked age-restricted, hidden from viewers in restricted mode. */
	readonly ageRestricted: boolean;
}

/** An upload session, as the API lays it out. */
interface Session {
	readonly id: string;
	readonly status: 'open' | 'completed' | 'aborted' | 'expired';
	readonly partSizeBytes?: number;
	readonly parts?: readonly PartUrl[];
	readonly receivedParts?: readonly LandedPart[];
}

export interface VideoUpload {
	readonly status: Readonly<Ref<UploadStatus>>;
	/** How much of the file has gone, from 0 to 1. */
	readonly progress: Readonly<Ref<number>>;
	/** What went wrong, for the viewer. */
	readonly problem: Readonly<Ref<string | undefined>>;
	/** Creates the draft and uploads its file; while a draft is being created, pressing again does nothing. */
	readonly start: (upload: NewUpload) => Promise<void>;
	/** Carries on `pending`, the upload of video `videoId` this device started, once its file is chosen again. */
	readonly resume: (videoId: string, pending: Readonly<PendingUpload>, file: Readonly<File>) => Promise<void>;
	/** Carries on after a failure, sending only the parts that did not land. */
	readonly retry: () => Promise<void>;
	/** Stops the upload and abandons its session; the draft stays. */
	readonly cancel: () => Promise<void>;
}

const STOPPED = 'The upload stopped. Check your connection and try again.';

/** The API, and how to ask it for what only the viewer's own channel may do: see useOwnerOnly. */
interface Calls {
	readonly api: StreamyApi;
	readonly ownerOnly: OwnerOnly;
}

/** Sends `file` straight to storage as `session` lays it out, and completes the session. */
const sendSession = async (
	{ api, ownerOnly }: Calls,
	{ file, session }: { readonly file: Readonly<File>; readonly session: Session },
	{ onProgress, signal }: { readonly onProgress: (share: number) => void; readonly signal: Readonly<AbortSignal> },
): Promise<void> => {
	await uploadFile(
		{
			file,
			// A session that does not say its part size takes the file whole.
			partSizeBytes: session.partSizeBytes ?? Math.max(1, file.size),
			urls: session.parts ?? [],
			landed: session.receivedParts ?? [],
		},
		{
			requestParts: async (partNumbers) => {
				const { parts } = await ownerOnly(async () =>
					api.video.createUploadParts(session.id, { partNumbers: [...partNumbers] }),
				);
				return parts;
			},
			complete: async (parts) => {
				await ownerOnly(async () => api.video.completeUpload(session.id, { parts: [...parts] }));
			},
		},
		{ putPart, onProgress, signal },
	);
};

/** One upload, once started: the draft it is of, its file, its session, and what stops it. */
interface Run {
	readonly videoId: string;
	readonly file: Readonly<File>;
	readonly uploadId: string;
	readonly controller: AbortController;
}

/** The upload a page makes of one video: its file straight to storage, in parts, resumable after a reload. */
class VideoUploader implements VideoUpload {
	public readonly status = shallowRef<UploadStatus>('choosing');

	public readonly progress = shallowRef(0);

	public readonly problem = shallowRef<string>();

	readonly #calls: Calls;

	#run: Run | undefined;

	/** Takes the API, and `owner`, which useOwnerOnly is: a refused upload is stopped as it says. */
	public constructor(api: StreamyApi, owner: typeof useOwnerOnly) {
		this.#calls = {
			api,
			ownerOnly: owner((refused) => {
				this.#refused(refused);
			}),
		};
	}

	public readonly start = async ({ file, title, categoryId, ageRestricted }: NewUpload): Promise<void> => {
		// One draft per press: a second press (or Enter twice) while the first is being created would make another.
		if (this.status.value !== 'choosing') {
			return;
		}
		this.status.value = 'creating';
		this.problem.value = undefined;
		try {
			const { video, upload } = await this.#calls.ownerOnly(async () =>
				this.#calls.api.video.createVideo({
					title,
					filename: file.name,
					sizeBytes: file.size,
					...(file.type === '' ? {} : { contentType: file.type }),
					...(categoryId === undefined ? {} : { categoryId }),
					ageRestricted,
				}),
			);
			keepPendingUpload(video.id, upload.id, file);
			await this.#go(video.id, file, upload);
		} catch {
			// A draft refused as not the viewer's has taken them back to the studio already, which says why.
			this.status.value = 'choosing';
			this.problem.value = 'The video could not be created. Check your connection and try again.';
		}
	};

	public readonly resume = async (
		videoId: string,
		pending: Readonly<PendingUpload>,
		file: Readonly<File>,
	): Promise<void> => {
		if (isSameFile(pending, file)) {
			await this.#carryOn(videoId, file, pending.uploadId);
		} else {
			this.problem.value = `Choose ${pending.name}, the file this upload started with.`;
		}
	};

	public readonly retry = async (): Promise<void> => {
		if (this.#run !== undefined) {
			await this.#carryOn(this.#run.videoId, this.#run.file, this.#run.uploadId);
		}
	};

	public readonly cancel = async (): Promise<void> => {
		const run = this.#run;
		this.status.value = 'cancelled';
		// There is always a run to stop: cancelling is offered only while one is under way.
		if (run !== undefined) {
			run.controller.abort();
			forgetPendingUpload(run.videoId);
			try {
				await this.#calls.api.video.abortUpload(run.uploadId);
			} catch {
				// The session expires on its own; the draft stays either way.
			}
		}
	};

	/**
	 * Stops the parts under way as the page goes, keeping the session and this device's note of it, so the upload can be
	 * carried on later.
	 */
	public readonly leave = (): void => {
		this.#run?.controller.abort();
	};

	/** Carries on session `uploadId` of video `videoId` if it is still open; otherwise says so, and forgets it. */
	async #carryOn(videoId: string, file: Readonly<File>, uploadId: string): Promise<void> {
		try {
			const session = await this.#calls.ownerOnly(async () => this.#calls.api.video.getUpload(uploadId));
			if (session.status === 'open') {
				await this.#go(videoId, file, session);
				return;
			}
			forgetPendingUpload(videoId);
			this.problem.value = 'This upload has expired. Delete the draft in the studio, and upload the video again.';
		} catch {
			this.problem.value = STOPPED;
		}
	}

	async #go(videoId: string, file: Readonly<File>, session: Session): Promise<void> {
		const controller = new AbortController();
		this.#run = { videoId, file, uploadId: session.id, controller };
		this.status.value = 'uploading';
		this.problem.value = undefined;
		try {
			await sendSession(
				this.#calls,
				{ file, session },
				{
					onProgress: (share) => {
						this.progress.value = share;
					},
					signal: controller.signal,
				},
			);
			forgetPendingUpload(videoId);
			this.status.value = 'done';
		} catch (error) {
			this.#stopped(error, controller.signal);
		}
	}

	/** Stops the upload as the API refuses it as not the viewer's, saying so until the studio takes over. */
	#refused(refused: Readonly<NotYoursError>): void {
		this.#run?.controller.abort();
		this.problem.value = refused.message;
		this.status.value = 'failed';
	}

	/** Says why the upload stopped, unless it was cancelled. */
	#stopped(error: unknown, signal: Readonly<AbortSignal>): void {
		if (!signal.aborted) {
			this.problem.value = error instanceof Error && error.message.includes('ETag') ? error.message : STOPPED;
			this.status.value = 'failed';
		}
	}
}

/**
 * The upload a page makes of one video: its file straight to storage, in parts, resumable after a reload. The parts
 * stop going when the page does.
 */
export const useVideoUpload = (): VideoUpload => {
	const uploader = new VideoUploader(useApi(), useOwnerOnly);
	onScopeDispose(uploader.leave);
	return uploader;
};
