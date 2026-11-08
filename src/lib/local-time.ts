const MS_PER_MINUTE = 60_000;
const MINUTES_LENGTH = 'YYYY-MM-DDTHH:mm'.length;

/** `iso` as a datetime-local field shows it: the viewer's own time, to the minute. */
export const toLocalInput = (iso: string): string => {
	const at = new Date(iso);
	return new Date(at.getTime() - at.getTimezoneOffset() * MS_PER_MINUTE).toISOString().slice(0, MINUTES_LENGTH);
};

/** The moment a datetime-local field's `value` names, in the viewer's own time; none for an empty or broken value. */
export const fromLocalInput = (value: string): Date | undefined => {
	const at = new Date(value);
	return Number.isNaN(at.getTime()) ? undefined : at;
};
