/** A video's tags as one line to edit, separated by commas. */
export const formatTags = (tags: readonly string[]): string => tags.join(', ');

/** The tags in `text`, separated by commas: each trimmed, without empty ones or repeats. */
export const parseTags = (text: string): string[] => [
	...new Set(
		text
			.split(',')
			.map((tag) => tag.trim())
			.filter((tag) => tag !== ''),
	),
];
