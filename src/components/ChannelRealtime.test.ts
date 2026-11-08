import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import ChannelRealtime from '@/components/ChannelRealtime.vue';
import { fakeInterval, mountAwayThenBack, sentOnceGone } from '@/components/testing';
import { REFRESH_MS } from '@/composables/use-refresh-while-in-view';
import { formatClock } from '@/lib/format';

const CHANNEL_ID = '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e';

/** The realtime section, the API answering its report with `answers` in turn. */
const mountSection = async (...answers: readonly Answer[]): Promise<MountedWithApi> =>
	mountWithApi({ [`/analytics/channels/${CHANNEL_ID}/realtime`]: answers }, () =>
		mount(ChannelRealtime, { props: { channelId: CHANNEL_ID } }),
	);

/** A realtime report of `views` in the window. */
const viewed = (views: number): Answer => [
	HTTP_OK,
	{ channelId: CHANNEL_ID, approximate: true, windowHours: 24, views },
];

/** When the figures were updated, as the section says it. */
const UPDATED_AT = '2026-11-08T14:05:00.000Z';
const updatedLine = (iso: string): string => `Updated ${formatClock(iso)}`;

describe('realtime figures', () => {
	it("shows the last hours' views as they happen, and the videos most watched in them", async () => {
		const { wrapper } = await mountSection([
			HTTP_OK,
			{
				channelId: CHANNEL_ID,
				approximate: true,
				windowHours: 24,
				views: 130,
				series: [{ at: '2026-11-03T13:00:00Z', views: 40 }, { at: '2026-11-03T14:00:00Z' }],
				topVideos: [
					{ videoId: '7a8b9c0d-1e2f-4a3b-8c4d-000000000001', title: 'Sea swim at dawn', totals: { views: 90 } },
					{ videoId: '7a8b9c0d-1e2f-4a3b-8c4d-000000000002' },
				],
			},
		]);

		expect(wrapper.text()).toContain('130 views in the last 24 hours');
		expect(wrapper.findAll('tbody tr')).toHaveLength(2);
		expect(wrapper.findAll('.bar-row').map((row) => row.text())).toStrictEqual([
			'Sea swim at dawn90',
			'Untitled video0',
		]);
	});

	it('reads a report that leaves everything out as nothing yet', async () => {
		const { wrapper } = await mountSection([HTTP_OK, { channelId: CHANNEL_ID, approximate: true }]);

		expect(wrapper.text()).toContain('0 views in the last 48 hours');
		expect(wrapper.findAll('.chart-figure').map((figure) => figure.text())).toStrictEqual([
			'Views per hourNothing to show for this period yet.',
			'Most viewed videos in that timeNothing to show for this period yet.',
		]);
	});
});

describe('realtime figures, kept up to date', () => {
	it('asks again every minute while the page is in view, saying when they were updated', async () => {
		fakeInterval(true);
		vi.setSystemTime(UPDATED_AT);
		const { wrapper } = await mountSection(viewed(130), viewed(142));
		expect(wrapper.text()).toContain(updatedLine(UPDATED_AT));
		await vi.advanceTimersByTimeAsync(REFRESH_MS);
		await flushPromises();

		expect(wrapper.text()).toContain('142 views in the last 24 hours');
		expect(wrapper.text()).toContain(updatedLine('2026-11-08T14:06:00.000Z'));
	});

	it('does not ask while the page is out of view, and asks once the viewer is back', async () => {
		const away = await mountAwayThenBack(async () => mountSection(viewed(130), viewed(142)), REFRESH_MS);

		// Only the first load while out of view; the figures of the second once back.
		expect([away.sentWhileAway, away.mounted.wrapper.text()]).toStrictEqual([1, expect.stringContaining('142 views')]);
	});

	it('keeps the figures shown when asking again fails, and says so', async () => {
		fakeInterval();
		const { wrapper } = await mountSection(viewed(130), UNAVAILABLE);
		await vi.advanceTimersByTimeAsync(REFRESH_MS);
		await flushPromises();

		expect(wrapper.text()).toContain('130 views in the last 24 hours');
		expect(wrapper.get('.updated').text()).toContain('newer figures could not be loaded, and are tried again shortly.');
	});

	it('stops asking once it is gone', async () => {
		await expect(sentOnceGone(async () => mountSection(viewed(130), viewed(142)), REFRESH_MS)).resolves.toBe(1);
	});

	it('leaves a first load that failed to its Try again, asking nothing more meanwhile', async () => {
		fakeInterval();
		const { wrapper, sentRequests } = await mountSection(UNAVAILABLE, viewed(142));
		await vi.advanceTimersByTimeAsync(REFRESH_MS);

		expect(sentRequests()).toHaveLength(1);
		expect(wrapper.get('[role="alert"]').text()).toContain('could not be loaded');
	});
});
