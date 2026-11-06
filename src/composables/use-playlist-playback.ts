import { computed, type ComputedRef } from 'vue';
import { useRouter } from 'vue-router';

import type { PlaylistsApi } from '@/api/domains/playlists-api.gen';
import { useApi } from '@/api/plugin';
import type { Playlist, PlaylistItem } from '@/api/types';
import { useAsync } from '@/composables/use-async';
import { placeIn, type PlaylistPlace } from '@/lib/playlist-place';
import { watchLocation } from '@/router/locations';

/** The most items one request may ask for: the API's ceiling. */
const PAGE_LIMIT = 100;
/** The most pages read after the first, so a vast playlist cannot hold the page up: past them, there is no next. */
const MAX_MORE_PAGES = 10;

type PlaylistCalls = Pick<PlaylistsApi, 'getPlaylist' | 'listPlaylistItems'>;

interface WholePlaylist {
	readonly playlist: Playlist;
	readonly items: readonly PlaylistItem[];
}

/** Where the rest of a playlist starts: its id, the cursor after the pages read, and how many more may be read. */
interface Rest {
	readonly id: string;
	readonly cursor: string | undefined;
	readonly pagesLeft: number;
}

/** The items after the pages read so far, a page at a time. */
const itemsAfter = async (calls: PlaylistCalls, { id, cursor, pagesLeft }: Rest): Promise<readonly PlaylistItem[]> => {
	if (cursor === undefined || pagesLeft === 0) {
		return [];
	}
	const page = await calls.listPlaylistItems(id, { cursor, limit: PAGE_LIMIT });
	return [...page.items, ...(await itemsAfter(calls, { id, cursor: page.nextCursor, pagesLeft: pagesLeft - 1 }))];
};

const loadWhole = async (calls: PlaylistCalls, id: string | undefined): Promise<WholePlaylist | undefined> => {
	if (id === undefined) {
		return undefined;
	}
	const { playlist, items } = await calls.getPlaylist(id);
	const rest = await itemsAfter(calls, { id, cursor: items.nextCursor, pagesLeft: MAX_MORE_PAGES });
	return { playlist, items: [...items.items, ...rest] };
};

export interface PlaylistPlayback {
	/** The playlist and all its items, once loaded; never, when the video is not watched from a playlist. */
	readonly whole: ComputedRef<WholePlaylist | undefined>;
	/** Where the video is in it; `undefined` until it has loaded, or when the video is not in it. */
	readonly place: ComputedRef<PlaylistPlace | undefined>;
	/** Moves on to the next playable video in the playlist, if there is one. */
	readonly playNext: () => Promise<void>;
}

/**
 * Plays through the playlist `playlistId()`, when there is one, from the video `videoId()`. The whole playlist is read
 * so the next and previous videos are known wherever the current one is in it. The playlist is extra to the page: if it
 * cannot be loaded, the video plays on its own.
 */
export const usePlaylistPlayback = (playlistId: () => string | undefined, videoId: () => string): PlaylistPlayback => {
	const api = useApi();
	const router = useRouter();
	const { state } = useAsync(async () => loadWhole(api.playlists, playlistId()), playlistId);
	const whole = computed(() => (state.value.status === 'ready' ? state.value.data : undefined));
	const place = computed(() => (whole.value === undefined ? undefined : placeIn(whole.value.items, videoId())));

	const playNext = async (): Promise<void> => {
		const next = place.value?.next;
		if (whole.value !== undefined && next !== undefined) {
			await router.push(watchLocation(next.videoId, whole.value.playlist.id));
		}
	};

	return { whole, place, playNext };
};
