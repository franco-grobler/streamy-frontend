import type { ReportTotals } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { formatCount, formatDuration, formatPercent } from '@/lib/format';

/** One headline figure: what it is, and its value as it reads. */
export interface Figure {
	readonly name: string;
	readonly value: string;
}

const SECONDS_PER_HOUR = 3600;

/** How far a report reached: views, watch time, how long a view lasts, subscribers won, clicks. */
export const reachFigures = (totals: DeepReadonly<ReportTotals>): Figure[] => [
	{ name: 'Views', value: formatCount(totals.views ?? 0) },
	{ name: 'Watch time, hours', value: formatCount((totals.watchTimeSeconds ?? 0) / SECONDS_PER_HOUR) },
	{ name: 'Average view', value: formatDuration(totals.averageViewDurationSeconds ?? 0) },
	{ name: 'Subscribers', value: formatCount((totals.subscribersGained ?? 0) - (totals.subscribersLost ?? 0)) },
	{ name: 'Click-through rate', value: formatPercent(totals.clickThroughRate ?? 0) },
];
