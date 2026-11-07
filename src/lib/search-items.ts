import type { SearchResult } from '@/api/types';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { videoCard, type VideoCardItem } from '@/lib/video-cards';

/** The kinds of thing a search finds, as the API names them in `type`. */
const SEARCH_TYPES = ['video', 'channel', 'playlist'] as const;

export type SearchType = (typeof SEARCH_TYPES)[number];

/** Whether `value`, such as a query parameter, names a kind of search result. */
export const isSearchType = (value: unknown): value is SearchType =>
	SEARCH_TYPES.some((searchType) => searchType === value);

type ChannelResult = NonNullable<SearchResult['channel']>;

type PlaylistResult = NonNullable<SearchResult['playlist']>;

/** One search result, of whichever kind. Keyed by kind and id, since a channel and a video may share neither. */
export type SearchItem =
	| { readonly id: string; readonly type: 'video'; readonly video: VideoCardItem }
	| { readonly id: string; readonly type: 'channel'; readonly channel: DeepReadonly<ChannelResult> }
	| { readonly id: string; readonly type: 'playlist'; readonly playlist: DeepReadonly<PlaylistResult> };

/** How a result of each kind is shown: from the record its `type` names, which may be missing. */
const READERS: Readonly<Record<SearchType, (result: DeepReadonly<SearchResult>) => SearchItem | undefined>> = {
	video: ({ video }) =>
		video === undefined ? undefined : { id: `video:${video.id}`, type: 'video', video: videoCard(video) },
	channel: ({ channel }) =>
		channel === undefined ? undefined : { id: `channel:${channel.id}`, type: 'channel', channel },
	playlist: ({ playlist }) =>
		playlist === undefined ? undefined : { id: `playlist:${playlist.id}`, type: 'playlist', playlist },
};

/**
 * Search `results` as the results page shows them. A result's `type` is the API's word for what it is, whatever other
 * records come with it; a result whose own record could not be fetched is left out.
 */
export const searchItems = (results: DeepReadonly<SearchResult[]>): SearchItem[] =>
	results.flatMap((result) => {
		const item = READERS[result.type](result);
		return item === undefined ? [] : [item];
	});
