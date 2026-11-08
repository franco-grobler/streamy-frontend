import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import { REPORT_PERIOD } from '@/api/testing/http';
import { checkTrafficSources } from '@/api/traffic-api';

const VIDEO_ID = '7a8b9c0d-1e2f-4a3b-8c4d-000000000001';

/** A traffic report with `items`, as the API sends it. */
const reportOf = (...items: readonly object[]): object => ({ videoId: VIDEO_ID, period: REPORT_PERIOD, items });

describe(checkTrafficSources, () => {
	it('keeps an item of a source the spec does not list yet, as the API named it, with the rest checked', async () => {
		const checked = await checkTrafficSources(reportOf({ source: 'search', views: 3 }, { source: 'shorts', views: 7 }));

		expect(checked).toMatchObject({ items: [{ source: 'search' }, { source: 'shorts' }] });
	});

	it('still fails a report whose item of an unknown source has something else wrong', async () => {
		await expect(checkTrafficSources(reportOf({ source: 'shorts', views: 'many' }))).rejects.toBeInstanceOf(ZodError);
	});
});
