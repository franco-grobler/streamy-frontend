import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel, ownProfile, video } from '@/api/testing/fixtures';
import { HTTP_FORBIDDEN, HTTP_OK, reportAnswer, UNAVAILABLE } from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import { pressButton } from '@/components/testing';
import { RouteName } from '@/router/routes';
import StudioVideoAnalyticsView from '@/views/StudioVideoAnalyticsView.vue';
import { mountSignedIn } from '@/views/testing';

const VIDEO_ID = '7a8b9c0d-1e2f-4a3b-8c4d-000000000001';
const BASE = `/analytics/videos/${VIDEO_ID}`;
/** The API's answer for this video's report, with `more` in it. */
const report = (more: Readonly<Record<string, unknown>>): Answer => reportAnswer({ videoId: VIDEO_ID }, more);

const OVERVIEW = report({ totals: { views: 830 }, series: [{ at: '2026-11-03T00:00:00Z', views: 830 }] });

const EVERY_REPORT: Routes = {
	[`${BASE}/overview`]: [OVERVIEW],
	[`${BASE}/retention`]: [
		report({
			buckets: [
				{ bucket: 0, positionSeconds: 0, share: 1 },
				{ bucket: 1, positionSeconds: 90, share: 0.55 },
			],
		}),
	],
	[`${BASE}/traffic-sources`]: [
		report({
			items: [
				{ source: 'search', views: 120 },
				{ source: 'feed', views: 610 },
				// One the API added after this app was built.
				{ source: 'shorts', views: 7 },
			],
		}),
	],
	[`${BASE}/demographics`]: [
		report({
			geography: [{ value: 'PT', views: 400 }],
			device: [
				{ value: 'mobile', views: 700 },
				{ value: 'watch', views: 3 },
			],
		}),
	],
	[`${BASE}/engagement`]: [report({ totals: { likes: 42, averagePercentageViewed: 0.48 } })],
};

const PROFILE: Answer = [HTTP_OK, ownProfile()];
const VIDEO_ANSWER: Answer = [HTTP_OK, video(VIDEO_ID)];
/** The fixture channel's video, which the page loads once before any report. */
const THE_VIDEO = { [`/videos/${VIDEO_ID}`]: [VIDEO_ANSWER] } as const;

/** The API's answers for the page: for the profile, the channel and the video, and the rest from `routes`. */
const pageRoutes = (routes: Routes): Routes => ({
	'/users/me': [PROFILE],
	[`/channels/${channel().id}`]: [[HTTP_OK, channel()]],
	...THE_VIDEO,
	...routes,
});

const mountView = (): VueWrapper => mount(StudioVideoAnalyticsView, { props: { id: VIDEO_ID } });

/**
 * The video's analytics page, signed in with the fixture channel remembered, answered by pageRoutes: every report, by
 * default.
 */
const mountPage = async (routes: Routes = EVERY_REPORT): ReturnType<typeof mountSignedIn> =>
	mountSignedIn(pageRoutes(routes), mountView, channel().id);

/** The requests the page made for reports, as against the profile, channel and video it loads first. */
const reportsAsked = (requests: readonly Request[]): readonly Request[] =>
	requests.filter((request) => new URL(request.url).pathname.startsWith('/analytics/'));

const section = (wrapper: VueWrapper, title: string): string =>
	wrapper
		.findAll('section.report-section')
		.find((found) => found.get('h2').text() === title)
		?.text() ?? '';

describe('video analytics', () => {
	it('shows how far the video reached, and how long viewers stayed', async () => {
		const { wrapper } = await mountPage();

		expect(section(wrapper, 'Overview')).toContain('Views830');
		expect(section(wrapper, 'Audience retention')).toContain('Share of viewers still watching');
		expect(wrapper.findAll('section.report-section tbody tr').map((row) => row.text())).toContain('1:3055%');
	});

	it('ranks where viewers came from, and says who they were', async () => {
		const { wrapper } = await mountPage();

		expect(wrapper.findAll('.bar-row').map((row) => row.text())).toStrictEqual([
			'Home and subscription feeds610',
			'Search120',
			'shorts7',
			'Portugal400',
			'Phone700',
			'watch3',
		]);
		expect(section(wrapper, 'Audience')).toContain('Nothing to show for this period yet.');
		expect(section(wrapper, 'Engagement')).toContain('Average viewed48%Likes42Dislikes0');
	});

	it('counts an engagement report without totals as nothing yet', async () => {
		const { wrapper } = await mountPage({ ...EVERY_REPORT, [`${BASE}/engagement`]: [report({})] });

		expect(section(wrapper, 'Engagement')).toContain('Likes0');
	});

	it('says which report could not be loaded, and tries it again', async () => {
		const { wrapper } = await mountPage({
			...EVERY_REPORT,
			[`${BASE}/overview`]: [UNAVAILABLE, OVERVIEW],
		});
		expect(section(wrapper, 'Overview')).toContain("The video's figures could not be loaded.");

		await pressButton(wrapper, 'Try again', 'section.report-section [role="alert"]');
		expect(section(wrapper, 'Overview')).toContain('Views830');
	});
});

describe('video analytics, over another period', () => {
	it('loads every report again', async () => {
		const twice: Record<string, readonly Answer[]> = {};
		for (const [path, answers] of Object.entries(EVERY_REPORT)) {
			twice[path] = [...answers, ...answers];
		}
		const { wrapper, sentRequests } = await mountPage(twice);
		await wrapper.setProps({ days: 90 });
		await flushPromises();

		expect(reportsAsked(sentRequests())).toHaveLength(10);
	});
});

describe('video analytics, its video', () => {
	it('names the video it is about, in its heading and the tab', async () => {
		const { wrapper } = await mountPage();

		expect([wrapper.get('h1').text(), document.title]).toStrictEqual([
			'Analytics: Night swim in the Atlantic',
			'Night swim in the Atlantic · Video analytics · Streamy',
		]);
	});

	it('says once that a video is not there, asking for no report', async () => {
		const { wrapper, sentRequests } = await mountPage({ [`/videos/${VIDEO_ID}`]: [[404, { message: 'Not found.' }]] });

		expect(wrapper.findAll('h1').map((heading) => heading.text())).toStrictEqual(["This video isn't available"]);
		expect(reportsAsked(sentRequests())).toHaveLength(0);
	});

	it('says a video on another channel is not theirs, keeping the channel this browser knows', async () => {
		const elsewhere = { ...video(VIDEO_ID), channelId: '0b1c2d3e-4f50-4a6b-8c7d-8e9f0a1b2c3d' };
		const { wrapper, sentRequests } = await mountPage({ [`/videos/${VIDEO_ID}`]: [[HTTP_OK, elsewhere]] });

		expect(wrapper.text()).toContain("This video isn't on your channel, so its figures aren't yours to see.");
		expect(reportsAsked(sentRequests())).toHaveLength(0);
		expect(localStorage.getItem(`streamy.own-channel.${ownProfile().id}`)).toBe(channel().id);
	});

	it('sends someone whose channel the studio does not know there first, asking for no report', async () => {
		const { wrapper, sentRequests } = await mountSignedIn(pageRoutes(EVERY_REPORT), mountView);

		expect([wrapper.get('h1').text(), wrapper.get('section').text()]).toStrictEqual([
			'Video analytics',
			expect.stringContaining('The studio does not know your channel yet.'),
		]);
		expect(reportsAsked(sentRequests())).toHaveLength(0);
	});
});

describe('video analytics, when its video cannot be had', () => {
	it.each([
		["the viewer's channel", { '/users/me': [UNAVAILABLE, PROFILE] }],
		['the video', { [`/videos/${VIDEO_ID}`]: [UNAVAILABLE, VIDEO_ANSWER] }],
	] as const)('loads %s again after a failure', async (_case, failing) => {
		const { wrapper } = await mountPage({ ...EVERY_REPORT, ...failing });
		expect(wrapper.find('[role="alert"]').exists()).toBe(true);
		await pressButton(wrapper, 'Try again');

		expect(wrapper.get('h1').text()).toBe('Analytics: Night swim in the Atlantic');
	});

	it('forgets the channel once, and goes back to the studio once, when every report is refused', async () => {
		const refused = Object.fromEntries(Object.keys(EVERY_REPORT).map((path) => [path, [[HTTP_FORBIDDEN, {}]]]));
		// The studio is lazy-loaded: loaded first, the trip back to it is all the test waits on.
		await import('@/views/StudioView.vue');
		const { router, sentRequests } = await mountPage({
			...refused,
			'/users/me': Array.from({ length: 7 }, () => PROFILE),
		});
		await flushPromises();

		expect(router.currentRoute.value.name).toBe(RouteName.Studio);
		// Once to know whose channel to show, once to forget it.
		expect(sentRequests().filter((request) => new URL(request.url).pathname === '/users/me')).toHaveLength(2);
	});
});
