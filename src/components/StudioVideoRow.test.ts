import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import { studioVideo } from '@/api/testing/fixtures';
import { HTTP_NOT_FOUND, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import type { Video } from '@/api/types';
import StudioVideoRow from '@/components/StudioVideoRow.vue';
import { fakeTimeouts } from '@/composables/testing';
import { keepPendingUpload } from '@/lib/pending-uploads';
import { mountWithApiAndRouter } from '@/router/testing';

const NOW = new Date('2026-10-30T18:00:00Z');
const PROCESSING = studioVideo(1, 'processing');
const JOB_PATH = `/videos/${PROCESSING.id}/transcode`;
const POLL_MS = 5000;

const job = (state: string, more: Readonly<Record<string, unknown>> = {}): Answer => [
	HTTP_OK,
	{ videoId: PROCESSING.id, state, ...more },
];

/** What a test sets about the row's video: the rest is the fixture's. */
interface Shown {
	readonly status: Video['status'];
	readonly visibility?: Video['visibility'];
	readonly scheduledAt?: string;
}

/** A row for the video `shown` describes, whose processing job the API answers with `answers` in turn, on a fake clock. */
const mountRow = async (
	{ status, visibility = 'public', scheduledAt }: Shown,
	...answers: readonly Answer[]
): ReturnType<typeof mountWithApiAndRouter> => {
	fakeTimeouts();
	const video = { ...studioVideo(1, status, visibility), ...(scheduledAt === undefined ? {} : { scheduledAt }) };
	return mountWithApiAndRouter({ [JOB_PATH]: answers }, () => mount(StudioVideoRow, { props: { video, now: NOW } }));
};

const factsOf = (wrapper: VueWrapper): readonly string[] => wrapper.findAll('.facts > span').map((part) => part.text());

/** Lets the clock run until the row asks again, and that answer settles. */
const nextRound = async (): Promise<void> => {
	await vi.advanceTimersByTimeAsync(POLL_MS);
	await flushPromises();
};

describe('studio video row', () => {
	it.each([
		['a published video', { status: 'published' }, ['Published', 'Public', 'Published 3 days ago']],
		['a draft', { status: 'draft', visibility: 'private' }, ['Draft', 'Private', 'Created last week']],
		[
			'a scheduled video',
			{ status: 'ready', visibility: 'unlisted', scheduledAt: '2026-11-04T18:00:00Z' },
			['Ready to publish', 'Unlisted', expect.stringMatching(/^Scheduled for .*2026/u)],
		],
	] as const)('says where %s is, who may see it, and when', async (_case, shown, facts) => {
		const { wrapper, sentRequests } = await mountRow(shown);

		expect(wrapper.get('h3 a').text()).toBe('Video 1');
		expect(wrapper.get('h3 a').attributes('href')).toBe(`/studio/videos/${studioVideo(1, 'draft').id}`);
		expect(factsOf(wrapper)).toStrictEqual(facts);
		expect(sentRequests()).toHaveLength(0);
	});
});

describe('studio video row, while uploading', () => {
	const UPLOADING = studioVideo(1, 'uploading');

	it('offers to carry on an upload this browser started', async () => {
		keepPendingUpload(UPLOADING.id, '5d6e7f80-9a1b-4c2d-8e3f-405162738495', new File(['x'], 'clip.mp4'));
		const { wrapper } = await mountRow({ status: 'uploading' });

		expect(wrapper.get('a[href^="/studio/upload"]').attributes('href')).toBe(`/studio/upload?resume=${UPLOADING.id}`);
	});

	it('offers nothing for an upload started elsewhere', async () => {
		localStorage.clear();
		const { wrapper } = await mountRow({ status: 'uploading' });

		expect(wrapper.find('a[href^="/studio/upload"]').exists()).toBe(false);
	});
});

describe('studio video row, while processing', () => {
	it('says how far encoding has got, until the video is ready', async () => {
		const { wrapper, sentRequests } = await mountRow(
			{ status: 'processing' },
			job('encoding', { progress: 0.42 }),
			job('completed'),
		);
		expect(factsOf(wrapper)[0]).toBe('Encoding, 42%');

		await nextRound();
		expect(factsOf(wrapper)[0]).toBe('Ready to publish');
		await nextRound();
		expect(sentRequests()).toHaveLength(2);
	});

	it('says why processing failed', async () => {
		const { wrapper } = await mountRow(
			{ status: 'processing' },
			job('failed', { failureReason: 'the file has no video track' }),
		);
		expect(factsOf(wrapper)[0]).toBe('Processing failed: the file has no video track');
	});

	it('asks again after a failed request', async () => {
		const { wrapper } = await mountRow({ status: 'processing' }, UNAVAILABLE, job('queued'));
		expect(factsOf(wrapper)[0]).toBe('Processing');

		await nextRound();
		expect(factsOf(wrapper)[0]).toBe('Waiting to be processed');
	});

	it('stops asking once the row goes', async () => {
		const { wrapper, sentRequests } = await mountRow({ status: 'processing' }, job('probing'), job('encoding'));
		expect(factsOf(wrapper)[0]).toBe('Starting to process');
		wrapper.unmount();

		await nextRound();
		expect(sentRequests()).toHaveLength(1);
	});
});

const NO_JOB: Answer = [HTTP_NOT_FOUND, { message: 'No job for that video.' }];

/** Lets the clock run `ms`, and whatever it asked settle. */
const wait = async (ms: number): Promise<void> => {
	await vi.advanceTimersByTimeAsync(ms);
	await flushPromises();
};

describe('studio video row, when the job cannot be had', () => {
	it('waits longer after each failed request: 5 s, then 10 s', async () => {
		const { sentRequests } = await mountRow({ status: 'processing' }, UNAVAILABLE, UNAVAILABLE, job('queued'));
		await wait(POLL_MS);
		const afterFive = sentRequests().length;
		await wait(POLL_MS);
		const afterTen = sentRequests().length;
		await wait(POLL_MS);

		expect([afterFive, afterTen, sentRequests().length]).toStrictEqual([2, 2, 3]);
	});

	it('stops asking once the API keeps saying there is no job, and says the video is waiting', async () => {
		const { wrapper, sentRequests } = await mountRow({ status: 'processing' }, NO_JOB, NO_JOB, NO_JOB, job('queued'));
		await wait(POLL_MS + 2 * POLL_MS);
		await wait(60_000);

		expect(sentRequests()).toHaveLength(3);
		expect(factsOf(wrapper)[0]).toBe('Waiting to be processed');
	});

	it('asks nothing while the tab is hidden, and asks again once it is shown', async () => {
		const shown = { hidden: true };
		Object.defineProperty(document, 'hidden', { configurable: true, get: () => shown.hidden });
		onTestFinished(() => {
			Reflect.deleteProperty(document, 'hidden');
		});
		const { sentRequests } = await mountRow({ status: 'processing' }, job('queued'));
		await wait(60_000);
		expect(sentRequests()).toHaveLength(0);

		shown.hidden = false;
		document.dispatchEvent(new Event('visibilitychange'));
		await flushPromises();
		expect(sentRequests()).toHaveLength(1);
	});
});
