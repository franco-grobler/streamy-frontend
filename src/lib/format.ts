const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86_400;
const SECONDS_PER_WEEK = 604_800;
// Calendar months and years vary; an age is a rough reading, so 30 and 365 days are near enough.
const SECONDS_PER_MONTH = 2_592_000;
const SECONDS_PER_YEAR = 31_536_000;
const PAD = 2;

/** A video's length as a player shows it: `4:05`, or `1:02:03` past an hour. */
export const formatDuration = (totalSeconds: number): string => {
	const seconds = Math.max(0, Math.floor(totalSeconds));
	const hours = Math.floor(seconds / SECONDS_PER_HOUR);
	const minutes = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
	const rest = String(seconds % SECONDS_PER_MINUTE).padStart(PAD, '0');
	return hours > 0 ? `${String(hours)}:${String(minutes).padStart(PAD, '0')}:${rest}` : `${String(minutes)}:${rest}`;
};

/** Numbers and times are written the way the reader's browser language writes them. */
const LOCALE = navigator.language;

const compact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });

/** A count with its noun, compact past a thousand: `1 view`, `950 views`, `1.2K views`. */
const counted =
	(one: string, other: string) =>
	(count: number): string =>
		`${compact.format(count)} ${count === 1 ? one : other}`;

/** A count on its own, compact past a thousand: `950`, `1.2K`. */
export const formatCount = (count: number): string => compact.format(count);

export const formatViews = counted('view', 'views');

export const formatReplies = counted('reply', 'replies');

export const formatVideos = counted('video', 'videos');

export const formatSubscribers = counted('subscriber', 'subscribers');

/** Watch time in hours, compact past a thousand: `12.5 hours`, `1.2K hours`. */
export const formatWatchHours = (seconds: number): string => `${compact.format(seconds / SECONDS_PER_HOUR)} hours`;

const monthYear = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });

/** When a channel was made: `Joined October 2024`. */
export const formatJoined = (iso: string): string => `Joined ${monthYear.format(new Date(iso))}`;

/** Moments as the reader's language writes them, with `options`. */
const moments = (options: Readonly<Intl.DateTimeFormatOptions>): ((iso: string) => string) => {
	const format = new Intl.DateTimeFormat(LOCALE, options);
	return (iso) => format.format(new Date(iso));
};

/** A moment as the reader's language writes a date and time: `2 Nov 2026, 18:00`. */
export const formatDateTime = moments({ dateStyle: 'medium', timeStyle: 'short' });

/** The day a report's point is for, as the reader's language writes it: `3 Nov`. Report days are UTC days. */
export const formatDay = moments({ day: 'numeric', month: 'short', timeZone: 'UTC' });

/** The hour a report's point is for, in the reader's own time: `3 Nov, 14:00`. */
export const formatHour = moments({ day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** The time of day an instant falls at, in the viewer's zone: "14:05", or as their locale writes it. */
export const formatClock = moments({ hour: 'numeric', minute: '2-digit' });

const percent = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 });

/** A share, from 0 to 1, as a percentage: `42%`. */
export const formatPercent = (share: number): string => percent.format(Math.min(1, Math.max(0, share)));

/** Each unit and how many seconds it holds, largest first: an age is told in the largest unit it fills. */
const UNITS: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
	['year', SECONDS_PER_YEAR],
	['month', SECONDS_PER_MONTH],
	['week', SECONDS_PER_WEEK],
	['day', SECONDS_PER_DAY],
	['hour', SECONDS_PER_HOUR],
	['minute', SECONDS_PER_MINUTE],
];

const relative = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
const MILLISECONDS_PER_SECOND = 1000;

/** How long ago `iso` was, from `now`: `3 days ago`, `last week`, `now`. */
export const formatAge = (iso: string, now: Readonly<Date>): string => {
	const seconds = Math.max(0, (now.getTime() - Date.parse(iso)) / MILLISECONDS_PER_SECOND);
	const unit = UNITS.find(([, size]) => seconds >= size);
	return unit === undefined ? relative.format(0, 'second') : relative.format(-Math.floor(seconds / unit[1]), unit[0]);
};

/** A code's name in the reader's language, from `names`; a code Intl does not know is shown as it is. */
const named =
	(names: Intl.DisplayNames) =>
	(code: string): string => {
		try {
			return names.of(code) ?? code;
		} catch {
			// A code that is not one at all.
			return code;
		}
	};

/** A language's name in the reader's language: `en` is "English". */
export const formatLanguage = named(new Intl.DisplayNames(LOCALE, { type: 'language', fallback: 'none' }));

/** A country's or region's name in the reader's language: `GB` is "United Kingdom". */
export const formatRegion = named(new Intl.DisplayNames(LOCALE, { type: 'region', fallback: 'none' }));
