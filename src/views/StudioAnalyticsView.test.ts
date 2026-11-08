import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel, ownProfile } from '@/api/testing/fixtures';
import { HTTP_FORBIDDEN, HTTP_OK, REPORT_PERIOD, reportAnswer, UNAVAILABLE } from '@/api/testing/http';
import { type Answer, paramsOf, type Routes } from '@/api/testing/stub-fetch';
import { failureHeading, pressButton } from '@/components/testing';
import { periodOf } from '@/lib/analytics-period';
import { RouteName } from '@/router/routes';
import StudioAnalyticsView from '@/views/StudioAnalyticsView.vue';
import { mountSignedIn } from '@/views/testing';

const CHANNEL_ID = channel().id;
const OVERVIEW_PATH = `/analytics/channels/${CHANNEL_ID}/overview`;
const VIDEOS_PATH = `/analytics/channels/${CHANNEL_ID}/videos`;
/** The channel's overview, as the API answers it, with `more` in place of what it has by default. */
const overview = (more: Readonly<Record<string, unknown>> = {}): Answer =>
	reportAnswer(
		{ channelId: CHANNEL_ID },
		{
			totals: {
				views: 1234,
				watchTimeSeconds: 45_000,
				averageViewDurationSeconds: 125,
				subscribersGained: 30,
				subscribersLost: 4,
				clickThroughRate: 0.052,
			},
			series: [
				{ at: '2026-11-02T00:00:00Z', views: 600 },
				{ at: '2026-11-03T00:00:00Z', views: 634 },
			],
			...more,
		},
	);
const VIDEOS: Answer = [
	HTTP_OK,
	{
		period: REPORT_PERIOD,
		items: [
			{
				videoId: '7a8b9c0d-1e2f-4a3b-8c4d-000000000001',
				title: 'Sea swim at dawn',
				totals: { views: 1200, watchTimeSeconds: 36_000, averagePercentageViewed: 0.61, engagementRate: 0.08 },
			},
			{ videoId: '7a8b9c0d-1e2f-4a3b-8c4d-000000000002' },
		],
	},
];

/** The analytics page, signed in with the fixture channel remembered, the API answering from `routes`. */
const mountPage = async (routes: Routes): ReturnType<typeof mountSignedIn> =>
	mountSignedIn(
		{
			'/users/me': [[HTTP_OK, ownProfile()]],
			[`/channels/${CHANNEL_ID}`]: [[HTTP_OK, channel()]],
			[`/analytics/channels/${CHANNEL_ID}/realtime`]: [[HTTP_OK, { channelId: CHANNEL_ID, approximate: true }]],
			...routes,
		},
		() => mount(StudioAnalyticsView),
		CHANNEL_ID,
	);

const totalsShown = (wrapper: VueWrapper): readonly string[] => wrapper.findAll('.tile').map((tile) => tile.text());
const rowsShown = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('.figures tbody tr').map((row) => row.text());

describe('analytics', () => {
	it("shows the channel's figures, its views day by day, and its videos, over the last four weeks", async () => {
		const { wrapper, sentRequests } = await mountPage({ [OVERVIEW_PATH]: [overview()], [VIDEOS_PATH]: [VIDEOS] });

		expect(totalsShown(wrapper)).toStrictEqual([
			'Views1.2K',
			'Watch time, hours12.5',
			'Average view2:05',
			'Subscribers26',
			'Click-through rate5%',
		]);
		expect(wrapper.findAll('figcaption').map((caption) => caption.text())).toContain('Views per day');
		expect(rowsShown(wrapper)).toStrictEqual(['Sea swim at dawn1.2K10 hours61%8%', 'Untitled video00 hours0%0%']);
		expect(paramsOf(sentRequests(), ['granularity', 'sort', 'limit'])).toContain(' | views | 20');
		expect(wrapper.get('section:nth-of-type(2)').text()).not.toContain('an estimate');
	});

	it('says when the latest days are an estimate, and counts what the report leaves out as nothing', async () => {
		const estimate = overview({
			period: { ...REPORT_PERIOD, approximate: true },
			totals: {},
			series: [{ at: '2026-11-03T00:00:00Z' }],
		});
		const { wrapper } = await mountPage({ [OVERVIEW_PATH]: [estimate], [VIDEOS_PATH]: [VIDEOS] });

		expect(wrapper.text()).toContain('The latest days are an estimate');
		expect(totalsShown(wrapper)).toStrictEqual([
			'Views0',
			'Watch time, hours0',
			'Average view0:00',
			'Subscribers0',
			'Click-through rate0%',
		]);
		expect(wrapper.get('.end-label').text()).toBe('0');
	});
});

describe('analytics, without a channel', () => {
	it('says when the channel could not be loaded', async () => {
		const { wrapper } = await mountSignedIn({ '/users/me': [UNAVAILABLE] }, () => mount(StudioAnalyticsView));

		expect(failureHeading(wrapper)).toBe('The channel could not be loaded');
	});

	it('sends someone whose channel the studio does not know there first', async () => {
		const { wrapper } = await mountSignedIn({ '/users/me': [[HTTP_OK, ownProfile()]] }, () =>
			mount(StudioAnalyticsView),
		);

		expect(wrapper.text()).toContain('The studio does not know your channel yet.');
	});
});

describe('analytics, changing what is shown', () => {
	it('offers each period as a link, with the one shown marked', async () => {
		const { wrapper } = await mountPage({ [OVERVIEW_PATH]: [overview()], [VIDEOS_PATH]: [VIDEOS] });

		expect(
			wrapper
				.findAll('.choice')
				.map((choice) => [choice.text(), choice.attributes('href'), choice.attributes('aria-current')]),
		).toStrictEqual([
			['Last 7 days', '/?days=7', undefined],
			['Last 28 days', '/', 'page'],
			['Last 90 days', '/?days=90', undefined],
		]);
	});

	it('loads another period, keeping the last in view meanwhile', async () => {
		const { wrapper, sentRequests } = await mountPage({
			[OVERVIEW_PATH]: [overview(), overview({ series: undefined })],
			[VIDEOS_PATH]: [VIDEOS, VIDEOS],
		});
		await wrapper.setProps({ days: 7 });
		expect(wrapper.get('section:nth-of-type(2) .report').classes()).toContain('stale');
		await flushPromises();

		const today = new Date();
		expect(paramsOf(sentRequests(), ['from'], OVERVIEW_PATH)).toStrictEqual([
			periodOf(28, today).from,
			periodOf(7, today).from,
		]);
		expect(wrapper.get('section:nth-of-type(2) .report').classes()).not.toContain('stale');
	});

	it('orders the videos another way', async () => {
		const { wrapper, sentRequests } = await mountPage({
			[OVERVIEW_PATH]: [overview()],
			[VIDEOS_PATH]: [VIDEOS, VIDEOS],
		});
		await wrapper.get('select[name="sort"]').setValue('watch-time');
		// Busy while the new order loads, so a screen reader knows the rows are about to change.
		expect(wrapper.get('section.report-section:last-of-type .report').attributes('aria-busy')).toBe('true');
		await flushPromises();

		expect(paramsOf(sentRequests(), ['sort'], VIDEOS_PATH)).toStrictEqual(['views', 'watch-time']);
		expect(wrapper.get('section.report-section:last-of-type .report').attributes('aria-busy')).toBe('false');
	});
});

describe('analytics, when the figures cannot be loaded', () => {
	it.each([
		[
			"the channel's figures",
			{ [OVERVIEW_PATH]: [UNAVAILABLE, overview()], [VIDEOS_PATH]: [VIDEOS] },
			'section.report-section:nth-of-type(2)',
		],
		[
			"the videos' figures",
			{ [OVERVIEW_PATH]: [overview()], [VIDEOS_PATH]: [UNAVAILABLE, VIDEOS] },
			'section.report-section:last-of-type',
		],
	] as const)('says so for %s, and tries again', async (_case, routes, section) => {
		const { wrapper } = await mountPage(routes);
		expect(wrapper.get(`${section} [role="alert"]`).text()).toContain('could not be loaded');

		await pressButton(wrapper, 'Try again', `${section} [role="alert"]`);
		expect(wrapper.find(`${section} [role="alert"]`).exists()).toBe(false);
	});

	it.each([
		["the channel's figures", { [OVERVIEW_PATH]: [[HTTP_FORBIDDEN, {}]], [VIDEOS_PATH]: [VIDEOS] }],
		["the videos' figures", { [OVERVIEW_PATH]: [overview()], [VIDEOS_PATH]: [[HTTP_FORBIDDEN, {}]] }],
	] as const)(
		'takes the viewer back to the studio, which forgets the channel, when %s are refused as not theirs',
		async (_case, refused) => {
			const profile = [HTTP_OK, ownProfile()] as const;
			// The studio is lazy-loaded: loaded first, the trip back to it is all the test waits on.
			await import('@/views/StudioView.vue');
			const { router } = await mountPage({ ...refused, '/users/me': [profile, profile] });

			await flushPromises();

			expect(router.currentRoute.value.name).toBe(RouteName.Studio);
			expect(localStorage.getItem(`streamy.own-channel.${ownProfile().id}`)).toBeNull();
		},
	);

	it('says when no video was watched in the period', async () => {
		const { wrapper } = await mountPage({
			[OVERVIEW_PATH]: [overview()],
			[VIDEOS_PATH]: [[HTTP_OK, { period: REPORT_PERIOD, items: [] }]],
		});

		expect(wrapper.get('section.report-section:last-of-type').text()).toContain(
			'None of your videos were watched in this period.',
		);
	});
});
