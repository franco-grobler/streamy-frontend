import { describe, expect, it } from 'vitest';

import { formatTags, parseTags } from '@/lib/video-tags';

describe(parseTags, () => {
	it('reads the tags between commas, trimmed', () => {
		expect(parseTags('sea, swim,dawn')).toStrictEqual(['sea', 'swim', 'dawn']);
	});

	it('leaves out empty tags and repeats', () => {
		expect(parseTags('sea,, sea , ,swim')).toStrictEqual(['sea', 'swim']);
		expect(parseTags('  ')).toStrictEqual([]);
	});
});

describe(formatTags, () => {
	it('writes the tags on one line, as parseTags reads them', () => {
		expect(parseTags(formatTags(['sea swim', 'dawn']))).toStrictEqual(['sea swim', 'dawn']);
	});
});
