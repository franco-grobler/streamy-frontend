import { describe, expect, it } from 'vitest';

import type { SearchResult } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { isSearchType, searchItems, type SearchType } from '@/lib/search-items';

const ID = '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6';

const VIDEO_RECORD = {
	id: ID,
	title: 'Night swim in the Atlantic',
	channelTitle: 'Cold Water Club',
	durationSeconds: 754,
};
const CHANNEL_RECORD = { id: ID, title: 'Cold Water Club', handle: '@coldwaterclub' } as const;
const VIDEO: SearchResult = { type: 'video', video: VIDEO_RECORD };
const CHANNEL: SearchResult = { type: 'channel', channel: CHANNEL_RECORD };
const PLAYLIST: SearchResult = { type: 'playlist', playlist: { id: ID, title: 'Winter swims', itemCount: 6 } };

/** A result of each kind that came without its own record, only another kind's. */
const SKIPPED: Readonly<Record<SearchType, DeepReadonly<SearchResult>>> = {
	video: { type: 'video', channel: CHANNEL_RECORD },
	channel: { type: 'channel', video: VIDEO_RECORD },
	playlist: { type: 'playlist', video: VIDEO_RECORD },
};

describe(searchItems, () => {
	it('keys each result by its kind and id, so results of different kinds never clash', () => {
		expect(searchItems([VIDEO, CHANNEL, PLAYLIST])).toMatchObject([
			{ id: `video:${ID}`, type: 'video' },
			{ id: `channel:${ID}`, type: 'channel' },
			{ id: `playlist:${ID}`, type: 'playlist' },
		]);
	});

	it('gives a video as a card shows it, and a channel or playlist as the API does', () => {
		expect(searchItems([VIDEO, CHANNEL, PLAYLIST])).toMatchObject([
			{ video: { videoId: ID, title: 'Night swim in the Atlantic', durationSeconds: 754 } },
			{ channel: CHANNEL.channel },
			{ playlist: PLAYLIST.playlist },
		]);
	});

	it('shows a result as the kind its type says, whatever other records come with it', () => {
		expect(searchItems([{ ...CHANNEL, video: VIDEO_RECORD }])).toMatchObject([
			{ type: 'channel', channel: CHANNEL.channel },
		]);
	});

	it.each(['video', 'channel', 'playlist'] as const)('leaves out a %s result whose own record is missing', (type) => {
		expect(searchItems([SKIPPED[type]])).toStrictEqual([]);
	});
});

describe(isSearchType, () => {
	it.each([
		['video', true],
		['channel', true],
		['playlist', true],
		['person', false],
		[undefined, false],
	])('says whether %s is a kind of result', (value, named) => {
		expect(isSearchType(value)).toBe(named);
	});
});
