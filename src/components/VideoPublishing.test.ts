import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { studioVideo } from '@/api/testing/fixtures';
import { HTTP_FORBIDDEN, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import type { Video } from '@/api/types';
import { submitForm } from '@/components/testing';
import VideoPublishing from '@/components/VideoPublishing.vue';
import { RouteName } from '@/router/routes';
import { formProblem, type MountedWithSession, mountWithSession } from '@/session/testing';

const READY = studioVideo(1, 'ready', 'private');
const PUBLISH_PATH = `/videos/${READY.id}/publish`;
const AHEAD = '2099-06-01T09:30';

/** What a test sets about the video: the rest is the fixture's. */
interface Shown {
	readonly status: Video['status'];
	readonly scheduledAt?: string;
}

/** The publishing section of a video `shown` describes, the API answering `answer` at `path`. */
const mountSection = async (
	{ status, scheduledAt }: Shown,
	path = PUBLISH_PATH,
	answer: Answer = [HTTP_OK, { ...READY, status: 'published', visibility: 'public' }],
): Promise<MountedWithSession> => {
	const video = { ...studioVideo(1, status, 'private'), ...(scheduledAt === undefined ? {} : { scheduledAt }) };
	return mountWithSession({ [path]: [answer] }, { path: '/' }, () => mount(VideoPublishing, { props: { video } }));
};

/** Chooses `visibility`, and when to publish, at `at` or now, then sends the form. */
const publish = async (wrapper: VueWrapper, visibility: string, at?: string): Promise<void> => {
	const when = at === undefined ? 'now' : 'later';
	await wrapper.get(`input[value="${visibility}"]`).setValue();
	// A video already published is not asked when.
	const choice = wrapper.find(`input[value="${when}"]`);
	if (choice.exists()) {
		await choice.setValue();
	}
	if (at !== undefined) {
		await wrapper.get('input[type="datetime-local"]').setValue(at);
	}
	await submitForm(wrapper, {});
};

const said = (wrapper: VueWrapper): string => wrapper.get('[role="status"]').text();

describe('publishing a video', () => {
	it.each([
		['a video ready to go', { status: 'ready' }],
		['a scheduled video, after all', { status: 'ready', scheduledAt: '2099-06-01T09:30:00Z' }],
	] as const)('publishes %s now, for whom it says', async (_case, shown) => {
		const { wrapper, sentBodies } = await mountSection(shown);
		await publish(wrapper, 'public');

		await expect(sentBodies()).resolves.toStrictEqual([{ visibility: 'public' }]);
		expect(said(wrapper)).toBe('Published.');
		expect(wrapper.emitted('saved')).toHaveLength(1);
	});

	it('says a video still processing will go out once it is ready', async () => {
		const { wrapper } = await mountSection({ status: 'processing' }, PUBLISH_PATH, [
			HTTP_OK,
			{ ...READY, status: 'processing' },
		]);
		await publish(wrapper, 'unlisted');

		expect(said(wrapper)).toBe('It will be published as soon as it is ready.');
	});

	it('schedules it for a time ahead', async () => {
		const { wrapper, sentBodies } = await mountSection({ status: 'ready' });
		await publish(wrapper, 'public', AHEAD);

		await expect(sentBodies()).resolves.toStrictEqual([
			{ visibility: 'public', scheduledAt: new Date(AHEAD).toISOString() },
		]);
		expect(said(wrapper)).toMatch(/^Scheduled for .*2099.*\.$/u);
	});

	it.each([
		['a time already past', '2001-01-01T09:00'],
		['no time', ''],
	])('will not schedule it for %s', async (_case, at) => {
		const { wrapper, sentRequests } = await mountSection({ status: 'ready' });
		await publish(wrapper, 'public', at);

		expect(formProblem(wrapper)).toBe('Choose a time to publish it that is still ahead.');
		expect(sentRequests()).toHaveLength(0);
	});
});

describe('publishing a scheduled video', () => {
	it('shows when a scheduled video goes out, ready to change', async () => {
		const { wrapper } = await mountSection({ status: 'ready', scheduledAt: '2099-06-01T09:30:00Z' });

		expect(wrapper.text()).toMatch(/Scheduled for .*2099.*\./u);
		expect(wrapper.get<HTMLInputElement>('input[value="later"]').element.checked).toBe(true);
		expect(wrapper.get('button[type="submit"]').text()).toBe('Schedule');
	});
});

describe('changing who can see a video', () => {
	it('changes only that, once it is out', async () => {
		const path = `/videos/${READY.id}/visibility`;
		const { wrapper, sentBodies } = await mountSection({ status: 'published' }, path);
		expect(wrapper.find('input[value="later"]').exists()).toBe(false);
		await publish(wrapper, 'unlisted');

		await expect(sentBodies()).resolves.toStrictEqual([{ visibility: 'unlisted' }]);
		expect(said(wrapper)).toBe('Visibility saved.');
	});

	it('says when it could not be saved, and why', async () => {
		const { wrapper } = await mountSection({ status: 'ready' }, PUBLISH_PATH, UNAVAILABLE);
		await publish(wrapper, 'public');

		expect(formProblem(wrapper)).toBe('It could not be saved. Try again in a moment.');
	});

	it("goes back to the studio, to say which channel is the viewer's, when the video is not theirs", async () => {
		const { wrapper, router } = await mountSection({ status: 'ready' }, PUBLISH_PATH, [
			HTTP_FORBIDDEN,
			{ message: 'Not yours.' },
		]);
		const replace = vi.spyOn(router, 'replace');
		await publish(wrapper, 'public');

		expect(replace).toHaveBeenCalledWith({ name: RouteName.Studio });
	});
});
