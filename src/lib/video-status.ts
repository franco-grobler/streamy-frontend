import type { TranscodeJob, Video } from '@/api/types';
import { formatPercent } from '@/lib/format';

/** Where a video is in its life, as its creator is told. */
export const STATUS_LABELS: Readonly<Record<Video['status'], string>> = {
	draft: 'Draft',
	uploading: 'Uploading',
	uploaded: 'Waiting to be processed',
	processing: 'Processing',
	ready: 'Ready to publish',
	published: 'Published',
	failed: 'Processing failed',
	deleted: 'Deleted',
};

export const VISIBILITY_LABELS: Readonly<Record<Video['visibility'], string>> = {
	public: 'Public',
	unlisted: 'Unlisted',
	private: 'Private',
};

/** Whether a video's file is being processed, so its job is worth asking after. */
export const isProcessing = (status: Video['status']): boolean => status === 'uploaded' || status === 'processing';

/** Each stage of a processing job, as its creator is told; a completed job leaves the video ready to publish. */
const STAGE_LABELS: Readonly<Record<TranscodeJob['state'], string>> = {
	queued: STATUS_LABELS.uploaded,
	leased: 'Starting to process',
	probing: 'Starting to process',
	encoding: 'Encoding',
	packaging: 'Packaging',
	completed: STATUS_LABELS.ready,
	failed: STATUS_LABELS.failed,
};

/** How far a processing job has got: its stage, with how much is encoded, or why it failed, when the API says. */
export const jobLabel = ({ state, progress, failureReason }: Readonly<TranscodeJob>): string => {
	const label = STAGE_LABELS[state];
	if (state === 'encoding' && progress !== undefined) {
		return `${label}, ${formatPercent(progress)}`;
	}
	return state === 'failed' && failureReason !== undefined ? `${label}: ${failureReason}` : label;
};
