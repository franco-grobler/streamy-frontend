import { describe, expect, it } from 'vitest';

import {
	formatCount,
	formatAge,
	formatDuration,
	formatJoined,
	formatLanguage,
	formatRegion,
	formatReplies,
	formatSubscribers,
	formatVideos,
	formatViews,
} from '@/lib/format';

/** The test body every table below shares: the formatter shows the row's input as the row's text. */
const expectShows =
	<TInput>(format: (input: TInput) => string) =>
	(input: TInput, shown: string): void => {
		expect(format(input)).toBe(shown);
	};

describe(formatDuration, () => {
	it.each([
		[0, '0:00'],
		[5, '0:05'],
		[754, '12:34'],
		[3723, '1:02:03'],
		[59.9, '0:59'],
		[-3, '0:00'],
	])('shows %d seconds as %s', expectShows(formatDuration));
});

describe(formatViews, () => {
	it.each([
		[1, '1 view'],
		[0, '0 views'],
		[950, '950 views'],
		[12_400, '12.4K views'],
		[3_000_000, '3M views'],
	])('shows %d as %s', expectShows(formatViews));
});

describe('replies, videos and subscribers', () => {
	it('are counted as views are, with their own nouns', () => {
		expect([
			formatReplies(1),
			formatReplies(3),
			formatVideos(1),
			formatVideos(12),
			formatSubscribers(1),
			formatSubscribers(48_200),
		]).toStrictEqual(['1 reply', '3 replies', '1 video', '12 videos', '1 subscriber', '48.2K subscribers']);
	});
});

describe(formatAge, () => {
	const now = new Date('2026-10-30T12:00:00Z');

	it.each([
		['2026-10-30T11:59:30Z', 'now'],
		['2026-10-30T11:45:00Z', '15 minutes ago'],
		['2026-10-30T09:00:00Z', '3 hours ago'],
		['2026-10-29T12:00:00Z', 'yesterday'],
		['2026-10-27T12:00:00Z', '3 days ago'],
		['2026-10-16T12:00:00Z', '2 weeks ago'],
		['2026-08-30T12:00:00Z', '2 months ago'],
		['2024-10-30T12:00:00Z', '2 years ago'],
		['2026-10-30T12:05:00Z', 'now'],
	])(
		'tells %s as %s',
		expectShows((iso: string) => formatAge(iso, now)),
	);
});

describe(formatLanguage, () => {
	it.each([
		['en', 'English'],
		['pt-BR', 'Brazilian Portuguese'],
		['qaa', 'qaa'],
		['not a language', 'not a language'],
	])('names %s as %s', expectShows(formatLanguage));
});

describe(formatJoined, () => {
	it('tells the month and year a channel was made', () => {
		expect(formatJoined('2024-10-03T12:00:00Z')).toBe('Joined October 2024');
	});
});

describe(formatCount, () => {
	it.each([
		[950, '950'],
		[1250, '1.3K'],
	])('shows %d as %s', expectShows(formatCount));
});

describe(formatRegion, () => {
	it.each([
		['GB', 'United Kingdom'],
		['ZA', 'South Africa'],
		['QQ', 'QQ'],
	])('names %s as %s', expectShows(formatRegion));
});
