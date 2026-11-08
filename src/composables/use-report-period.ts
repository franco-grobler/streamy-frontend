import { computed, type ComputedRef } from 'vue';

import { type PeriodDays, periodOf, type ReportPeriod } from '@/lib/analytics-period';

/** The period an analytics page reports on: the `days()` up to and including today, as the API takes them. */
export const useReportPeriod = (days: () => PeriodDays): ComputedRef<ReportPeriod> =>
	computed(() => periodOf(days(), new Date()));
