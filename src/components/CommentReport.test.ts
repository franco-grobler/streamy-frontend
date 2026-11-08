import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { comment } from '@/api/testing/fixtures';
import { HTTP_ACCEPTED, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import CommentReport from '@/components/CommentReport.vue';
import { submitText } from '@/components/testing';
import { formProblem, mountWithSession, type MountedWithSession, type SessionPlace } from '@/session/testing';

const COMMENT = comment();
const REPORT_PATH = `/comments/${COMMENT.id}/report`;
const WATCH_PATH = `/watch/${COMMENT.videoId}`;
const ACCEPTED: Answer = [HTTP_ACCEPTED];

const SIGNED_IN: SessionPlace = { path: WATCH_PATH };
const SIGNED_OUT: SessionPlace = { ...SIGNED_IN, signedIn: false };

/** The report for the fixture comment, on its watch page, for a viewer at `place`; its sends answered `answers`. */
const mountReport = async (place: SessionPlace, ...answers: readonly Answer[]): Promise<MountedWithSession> =>
	mountWithSession({ [REPORT_PATH]: answers }, place, () => mount(CommentReport, { props: { comment: COMMENT } }));

/** Opens the report form, picks `reason`, says `detail`, and sends it. */
const report = async (wrapper: VueWrapper, reason: string, detail = ''): Promise<void> => {
	await wrapper.get('button.report').trigger('click');
	await wrapper.get(`input[value="${reason}"]`).setValue(true);
	await submitText(wrapper, detail);
};

describe('comment report', () => {
	it('offers the reasons the API takes, and room for more, none of it required but the reason', async () => {
		const { wrapper } = await mountReport(SIGNED_IN);
		await wrapper.get('button.report').trigger('click');

		expect(wrapper.get('legend').text()).toBe('Why are you reporting this comment?');
		expect(wrapper.findAll('input[type="radio"]').map((radio) => radio.attributes('value'))).toStrictEqual([
			'spam',
			'harassment',
			'hate-speech',
			'misinformation',
			'sexual-content',
			'violence',
			'other',
		]);
		expect(wrapper.get('textarea').attributes('required')).toBeUndefined();
	});

	it('sends the reason and what else was said, then says it was reported', async () => {
		const { wrapper, sentBodies } = await mountReport(SIGNED_IN, ACCEPTED);
		await report(wrapper, 'harassment', '  Second time this week.  ');

		await expect(sentBodies()).resolves.toStrictEqual([{ reason: 'harassment', detail: 'Second time this week.' }]);
		expect(wrapper.get('[role="status"]').text()).toBe('Reported. The channel and Streamy will look at it.');
		expect(wrapper.find('form').exists()).toBe(false);
	});

	it('puts focus on the first reason when opened, and on what it says once sent', async () => {
		const { wrapper } = await mountWithSession({ [REPORT_PATH]: [ACCEPTED] }, SIGNED_IN, () =>
			mount(CommentReport, { props: { comment: COMMENT }, attachTo: document.body }),
		);
		await wrapper.get('button.report').trigger('click');
		expect(document.activeElement).toBe(wrapper.get('input[value="spam"]').element);

		await submitText(wrapper, '');
		expect(document.activeElement).toBe(wrapper.get('[role="status"]').element);
	});

	it('sends the reason alone when nothing else was said', async () => {
		const { wrapper, sentBodies } = await mountReport(SIGNED_IN, ACCEPTED);
		await report(wrapper, 'spam');
		await expect(sentBodies()).resolves.toStrictEqual([{ reason: 'spam' }]);
	});
});

describe('comment report, when it cannot be made', () => {
	it.each([
		['the API cannot take it now', [UNAVAILABLE], 'Your report could not be sent. Try again in a moment.'],
		['it cannot be sent', [], 'Your report could not be sent. Check your connection and try again.'],
	])('says so, keeping the form, when %s', async (_case, answers: readonly Answer[], problem) => {
		const { wrapper } = await mountReport(SIGNED_IN, ...answers);
		await report(wrapper, 'spam');

		expect(formProblem(wrapper)).toBe(problem);
		expect(wrapper.find('form').exists()).toBe(true);
	});

	it('asks a signed-out viewer to sign in first', async () => {
		const { wrapper, whenSignInAsked } = await mountReport(SIGNED_OUT);
		await wrapper.get('button.report').trigger('click');

		await expect(whenSignInAsked()).resolves.toMatchObject({ query: { next: WATCH_PATH } });
		expect(wrapper.find('form').exists()).toBe(false);
	});
});
