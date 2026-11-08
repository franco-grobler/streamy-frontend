import type { AnalyticsApi } from '@/api/domains/analytics-api.gen';

const WEEK = 7;
const FOUR_WEEKS = 28;
const QUARTER = 90;

/** How far back a report reaches, in days up to and including today. */
export type PeriodDays = typeof WEEK | typeof FOUR_WEEKS | typeof QUARTER;

export const PERIOD_DAYS: readonly PeriodDays[] = [WEEK, FOUR_WEEKS, QUARTER];

/** The period a report opens on: the last four weeks. */
export const DEFAULT_PERIOD_DAYS: PeriodDays = FOUR_WEEKS;

/** The period `value` names in the address (`?days=7`); the default for anything else, or nothing. */
export const periodDaysOf = (value: unknown): PeriodDays =>
	PERIOD_DAYS.find((days) => String(days) === value) ?? DEFAULT_PERIOD_DAYS;

const MS_PER_DAY = 86_400_000;
const DATE_LENGTH = 'YYYY-MM-DD'.length;

/** A report's period, as the API takes it: the first and last days, inclusive, as UTC dates. */
export interface ReportPeriod {
	readonly from: string;
	readonly to: string;
}

/** What each report on a video's analytics page takes: the video, and the days it covers. */
export interface VideoReportProps {
	readonly videoId: string;
	readonly period: ReportPeriod;
}

/**
 * The `days` days up to and including `today`'s UTC date. The API's days are UTC days (its reports anchor every period
 * at midnight UTC, and count each view into the UTC day it happened on), so "today" is the UTC date, not the local one:
 * at 01:00 in Johannesburg the period still ends yesterday, and at 22:00 in New York it already ends tomorrow, as the
 * figures do. formatDay shows those days in UTC for the same reason.
 */
export const periodOf = (days: PeriodDays, today: Readonly<Date>): ReportPeriod => ({
	from: new Date(today.getTime() - (days - 1) * MS_PER_DAY).toISOString().slice(0, DATE_LENGTH),
	to: today.toISOString().slice(0, DATE_LENGTH),
});

/** Loads one of the API's analytics reports, `TReport`, for a report section. */
export type ReportLoader<TReport extends keyof AnalyticsApi> = () => ReturnType<AnalyticsApi[TReport]>;
