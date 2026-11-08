import { onScopeDispose, type Ref, shallowRef } from 'vue';

import { isNotFound } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import type { TranscodeJob } from '@/api/types';

/** How often a video still being processed is asked after, while the API answers. */
const POLL_MS = 5000;

/** The longest wait between two asks: after failed requests the wait doubles (5 s, 10 s, 20 s, 40 s) up to this. */
const MAX_WAIT_MS = 60_000;

/** How many answers in a row saying the video has no job before the row stops asking. */
const MISSING_LIMIT = 3;

const settled = (job?: Readonly<TranscodeJob>): boolean => job?.state === 'completed' || job?.state === 'failed';

export interface TranscodeProgress {
	/** The video's processing job, once the API has answered with it. */
	readonly job: Readonly<Ref<TranscodeJob | undefined>>;
	/** Whether the row stopped asking because the API kept answering that the video has no job yet. */
	readonly waiting: Readonly<Ref<boolean>>;
}

/** The wait before the next ask, after `failures` failed requests in a row. */
const waitAfter = (failures: number): number =>
	failures === 0 ? POLL_MS : Math.min(POLL_MS * 2 ** (failures - 1), MAX_WAIT_MS);

/**
 * The processing job of a video that is `processing`, asked after until it completes or fails, and no longer once the
 * component using it goes. A failed request is asked again after a wait that grows up to a minute, and nothing is asked
 * while the tab is hidden. A job that keeps not being found (never queued, or lost) stops the asking, and `waiting`
 * says so, until the page is loaded again.
 */
export const useTranscodeJob = (videoId: string, processing: boolean): TranscodeProgress => {
	const api = useApi();
	const job = shallowRef<TranscodeJob>();
	const waiting = shallowRef(false);
	const round: { timer?: ReturnType<typeof setTimeout>; gone: boolean; failures: number; missing: number } = {
		gone: false,
		failures: 0,
		missing: 0,
	};

	const poll = {
		/** Asks now, or once the tab is shown again: a hidden tab asks nothing. */
		ask: (): void => {
			if (document.hidden) {
				document.addEventListener('visibilitychange', poll.ask, { once: true });
				return;
			}
			void poll.check();
		},
		check: async (): Promise<void> => {
			try {
				job.value = await api.video.getVideoTranscodeStatus(videoId);
				Object.assign(round, { failures: 0, missing: 0 });
			} catch (error) {
				Object.assign(round, { failures: round.failures + 1, missing: isNotFound(error) ? round.missing + 1 : 0 });
			}
			waiting.value = round.missing >= MISSING_LIMIT;
			if (!round.gone && !waiting.value && !settled(job.value)) {
				round.timer = setTimeout(poll.ask, waitAfter(round.failures));
			}
		},
	};

	if (processing) {
		poll.ask();
	}
	onScopeDispose(() => {
		round.gone = true;
		clearTimeout(round.timer);
		document.removeEventListener('visibilitychange', poll.ask);
	});
	return { job, waiting };
};
