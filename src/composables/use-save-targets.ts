import { type Ref, shallowRef } from 'vue';

import type { PlaylistsApi } from '@/api/domains/playlists-api.gen';
import { useApi } from '@/api/plugin';
import type { Playlist, PlaylistItem } from '@/api/types';
import { type AsyncResource, useAsync } from '@/composables/use-async';
import { failureMessage } from '@/composables/use-form';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { inBatches } from '@/lib/in-batches';
import type { PlaylistVisibility } from '@/lib/playlist-visibility';
import { MAX_PAGE_SIZE, readPages, readSomePages } from '@/lib/read-pages';

/** The most pages read of the viewer's playlists, and of each one's items. */
const MAX_PAGES = 10;

/** How many playlists' items are read at once, so opening the dialog doesn't send every request in one burst. */
const AT_ONCE = 4;

/** One of the viewer's playlists a video can be saved to, and its item there while it is saved. */
interface SaveTarget {
	readonly playlist: DeepReadonly<Playlist>;
	/** The video's item in the playlist, while it is saved there; taking it out names the item. */
	readonly itemId: string | undefined;
	/** Why whether the video is in it can't be told: too long to read whole, or its items could not be read. */
	readonly unknown: 'too-long' | 'unreadable' | undefined;
}

/** A playlist to make, with the video saved to it. */
interface NewPlaylist {
	readonly title: string;
	readonly visibility: PlaylistVisibility;
}

type SaveCalls = Pick<PlaylistsApi, 'listPlaylistItems' | 'listPlaylists'>;

/**
 * Where `videoId` is in `playlist`. Past the pages read, a video not found may still be there, and a playlist whose
 * items can't be read says nothing either: both are unknown, never "not there".
 * TODO(franco-grobler/streamy-backend#11): the API cannot say which playlists hold a video, so each one's items are
 * read; ask it once that lands.
 */
const placeIn = async (calls: SaveCalls, playlist: DeepReadonly<Playlist>, videoId: string): Promise<SaveTarget> => {
	try {
		const { items, complete } = await readSomePages<DeepReadonly<PlaylistItem>>(
			async (query) => calls.listPlaylistItems(playlist.id, { ...query, limit: MAX_PAGE_SIZE }),
			MAX_PAGES,
		);
		const itemId = items.find((item) => item.videoId === videoId)?.id;
		return { playlist, itemId, unknown: itemId === undefined && !complete ? 'too-long' : undefined };
	} catch {
		return { playlist, itemId: undefined, unknown: 'unreadable' };
	}
};

/** Watch Later comes first: it is where a video is most often saved. */
const watchLaterFirst = (one: DeepReadonly<Playlist>, other: DeepReadonly<Playlist>): number =>
	Number(other.kind === 'watch-later') - Number(one.kind === 'watch-later');

/**
 * The viewer's playlists, and where `videoId` is in each, a few playlists at a time. Liked Videos is left out: liking a
 * video fills it.
 */
const loadTargets = async (calls: SaveCalls, videoId: string): Promise<readonly SaveTarget[]> => {
	const playlists: readonly DeepReadonly<Playlist>[] = await readPages(
		async (query) => calls.listPlaylists({ ...query, limit: MAX_PAGE_SIZE }),
		MAX_PAGES,
	);
	const writable = playlists.filter((playlist) => playlist.kind !== 'liked').toSorted(watchLaterFirst);
	return inBatches(writable, AT_ONCE, async (playlist) => placeIn(calls, playlist, videoId));
};

type WriteCalls = Pick<
	PlaylistsApi,
	'addPlaylistItem' | 'addToWatchLater' | 'deletePlaylistItem' | 'removeFromWatchLater'
>;

// Watch Later has paths of its own, which take the video rather than the item.

/** Saves `videoId` to `playlist`, and resolves to its item there. */
const saveTo = async (calls: WriteCalls, videoId: string, playlist: DeepReadonly<Playlist>): Promise<string> => {
	const item =
		playlist.kind === 'watch-later'
			? await calls.addToWatchLater(videoId)
			: await calls.addPlaylistItem(playlist.id, { videoId });
	return item.id;
};

/** Takes `videoId`, as the item `itemId`, out of `playlist`. */
const takeOut = async (
	calls: WriteCalls,
	videoId: string,
	{ playlist, itemId }: { readonly playlist: DeepReadonly<Playlist>; readonly itemId: string },
): Promise<void> => {
	await (playlist.kind === 'watch-later'
		? calls.removeFromWatchLater(videoId)
		: calls.deletePlaylistItem(playlist.id, itemId));
};

/** Saves `videoId` to the target's playlist, or takes it out, and resolves to its item there afterwards, if any. */
const change = async (
	calls: WriteCalls,
	videoId: string,
	{ playlist, itemId }: SaveTarget,
): Promise<string | undefined> => {
	if (itemId === undefined) {
		return saveTo(calls, videoId, playlist);
	}
	await takeOut(calls, videoId, { playlist, itemId });
	return undefined;
};

export interface SaveTargets {
	/** Where loading the playlists is. */
	readonly state: AsyncResource<void>['state'];
	readonly reload: () => Promise<void>;
	readonly targets: Readonly<Ref<readonly SaveTarget[]>>;
	/** The playlist a change is being made to: one change at a time. */
	readonly pending: Readonly<Ref<string | undefined>>;
	/** What went wrong with the last change, for the viewer. */
	readonly problem: Readonly<Ref<string | undefined>>;
	/** Saves the video to a playlist it is not in, or takes it out of one it is in; not one where that is unknown. */
	readonly toggle: (target: SaveTarget) => Promise<void>;
	/**
	 * Makes a playlist and saves the video to it. Throws when the playlist could not be made, and an UnsavedError when it
	 * was made but the video could not be saved to it.
	 */
	readonly createAndSave: (playlist: NewPlaylist) => Promise<void>;
}

/** A playlist made, and listed, but the video could not be saved to it: the error is the save's `cause`. */
export class UnsavedError extends Error {
	/** The playlist's title, as made. */
	public readonly title: string;

	public constructor(title: string, cause: unknown) {
		super(`The playlist “${title}” was made, but the video could not be saved to it.`, { cause });
		this.name = 'UnsavedError';
		this.title = title;
	}
}

/** The playlists the viewer can save `videoId()` to, and saving it to them or taking it out. */
export const useSaveTargets = (videoId: () => string): SaveTargets => {
	const api = useApi();
	const targets = shallowRef<readonly SaveTarget[]>([]);
	const pending = shallowRef<string>();
	const problem = shallowRef<string>();
	const { state, reload } = useAsync(async () => {
		targets.value = await loadTargets(api.playlists, videoId());
	});

	const setItem = (playlistId: string, itemId?: string): void => {
		targets.value = targets.value.map((target) => (target.playlist.id === playlistId ? { ...target, itemId } : target));
	};

	const toggle = async (target: SaveTarget): Promise<void> => {
		if (pending.value !== undefined || target.unknown !== undefined) {
			return;
		}
		pending.value = target.playlist.id;
		problem.value = undefined;
		try {
			setItem(target.playlist.id, await change(api.playlists, videoId(), target));
		} catch (error) {
			problem.value = failureMessage(`“${target.playlist.title}” could not be changed`, error);
		} finally {
			pending.value = undefined;
		}
	};

	/*
	 * The new playlist is saved to directly: through toggle, the save would be skipped while another change is under
	 * way. Made and listed either way, so a failed save is one press away from trying again.
	 */
	const createAndSave = async ({ title, visibility }: NewPlaylist): Promise<void> => {
		const playlist = await api.playlists.createPlaylist({ title, visibility });
		targets.value = [...targets.value, { playlist, itemId: undefined, unknown: undefined }];
		try {
			setItem(playlist.id, await saveTo(api.playlists, videoId(), playlist));
		} catch (error) {
			throw new UnsavedError(playlist.title, error);
		}
	};

	return { state, reload, targets, pending, problem, toggle, createAndSave };
};
