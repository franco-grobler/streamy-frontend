import type { ChartPoint } from '@/lib/chart-scale';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { formatDay } from '@/lib/format';

/** A report's day-by-day series, as the API gives it. */
type Series = DeepReadonly<{ at: string; views?: number }[]> | undefined;

/** Views per day, as a line chart draws them; a day the report leaves out had none. */
export const viewsPerDay = (series: Series): ChartPoint[] =>
	(series ?? []).map((point) => ({ label: formatDay(point.at), value: point.views ?? 0 }));
