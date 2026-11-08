import { BaseApi } from '@/api/base-api';
import type { GetVideoTrafficSourcesData } from '@/api/generated';
import { getVideoTrafficSources } from '@/api/generated/sdk.gen';
import { zGetVideoTrafficSourcesResponse } from '@/api/generated/zod.gen';
import { openEnumParser } from '@/api/open-enum';
import type { TrafficReport } from '@/api/types';

/**
 * Checks a video's traffic sources as the spec says, but for `source`. The spec lists the sources as a closed set, so
 * one it doesn't list yet would fail the whole report (franco-grobler/streamy-backend#10): such an item is checked as
 * if of a known source, and keeps the source it arrived with. Anything else wrong still fails the report.
 */
export const checkTrafficSources = openEnumParser({
	schema: zGetVideoTrafficSourcesResponse,
	field: 'source',
	standIn: 'external',
});

/** A video's traffic sources, read so that a source the spec doesn't list yet can't fail the report. */
export class TrafficApi extends BaseApi {
	/**
	 * Where the video's views came from over the period. The client keeps what arrived and only checks it with its
	 * validator, so a source the spec doesn't list reaches the page as the API named it.
	 */
	public async sources(
		id: string,
		query: Readonly<NonNullable<GetVideoTrafficSourcesData['query']>>,
	): Promise<TrafficReport> {
		return this.send(getVideoTrafficSources, {
			path: { id },
			query: { ...query },
			responseValidator: checkTrafficSources,
		});
	}
}
