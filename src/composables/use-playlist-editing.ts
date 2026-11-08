import { type Ref, shallowRef } from 'vue';

import { isForbidden, isNotFound } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import type { PlaylistItem } from '@/api/types';
import { failureMessage } from '@/composables/use-form';
import type { Pages } from '@/composables/use-pages';

type Item = Readonly<PlaylistItem>;

/** The items listed, and how to replace them. */
type Items = Pick<Pages<Item>, 'items' | 'setItems'>;

export interface PlaylistEditing {
	/** What went wrong with the last change, for the viewer. */
	readonly problem: Readonly<Ref<string | undefined>>;
	/** Whether a change is on its way to the API: the controls say they do nothing until it is through. */
	readonly busy: Readonly<Ref<boolean>>;
	/** Moves the item at `index` one place up (-1) or down (1); at either end, nothing happens. */
	readonly move: (index: number, by: -1 | 1) => Promise<void>;
	/** Removes the item at `index`, and says whether it went. */
	readonly remove: (index: number) => Promise<boolean>;
	/** Takes the item at `index` off Liked videos by unliking its video, and says whether it went. */
	readonly unlike: (index: number) => Promise<boolean>;
}

/** A change to the list: how it looks with the change, and how to undo it on whatever the list holds by then. */
interface Change {
	readonly apply: (items: readonly Item[]) => readonly Item[];
	readonly undo: (items: readonly Item[]) => readonly Item[];
	readonly send: () => Promise<unknown>;
	/** What was done to the video, for the message when it couldn't be: "moved", "removed". */
	readonly verb: string;
}

/** `items` with `item` taken out (by id) and put back after the item `after` (by id), or at the front without one. */
const placeAfter = (items: readonly Item[], item: Item, after: string | undefined): readonly Item[] => {
	const others = items.filter((other) => other.id !== item.id);
	return others.toSpliced(others.findIndex((other) => other.id === after) + 1, 0, item);
};

/** How an item is taken off the list: what is sent for it, and what was done to it, for the message: "removed". */
interface TakeOff {
	readonly send: (item: Item) => Promise<unknown>;
	readonly verb: string;
}

/** Sends `send`: already gone (from another tab, say) is what was asked for, so a 404 counts as done. */
const unlessGone = async (send: () => Promise<unknown>): Promise<void> => {
	try {
		await send();
	} catch (error) {
		if (!isNotFound(error)) {
			throw error;
		}
	}
};

/** What went wrong with sending a change, for the viewer: a playlist no longer theirs to change says so. */
const problemWith = (verb: string, error: unknown): string =>
	isForbidden(error)
		? `The video could not be ${verb}: this playlist isn't yours to change any more.`
		: failureMessage(`The video could not be ${verb}`, error);

/**
 * Changes to `pages`, one at a time, each shown before the API has it. One the API refuses is undone by itself: a page
 * that "Show more" added meanwhile stays, as the list is never put back to how it was before.
 */
const useChanges = (
	pages: Items,
): Pick<PlaylistEditing, 'problem' | 'busy'> & {
	readonly make: (change: Change) => Promise<boolean>;
} => {
	const problem = shallowRef<string>();
	const busy = shallowRef(false);
	/** Sends a change already shown; undoes it and says why when the API refuses it. */
	const sendOrUndo = async ({ undo, send, verb }: Change): Promise<boolean> => {
		try {
			await send();
			return true;
		} catch (error) {
			pages.setItems(undo(pages.items.value));
			problem.value = problemWith(verb, error);
			return false;
		}
	};
	const make = async (change: Change): Promise<boolean> => {
		if (busy.value) {
			return false;
		}
		busy.value = true;
		problem.value = undefined;
		pages.setItems(change.apply(pages.items.value));
		const done = await sendOrUndo(change);
		busy.value = false;
		return done;
	};
	return { problem, busy, make };
};

/** Moves and removes the items of the playlist `playlistId()`, as `pages` holds them. */
export const usePlaylistEditing = (playlistId: () => string, pages: Items): PlaylistEditing => {
	const api = useApi();
	const { problem, busy, make } = useChanges(pages);

	const move = async (index: number, by: -1 | 1): Promise<void> => {
		const items = pages.items.value;
		const moved = items[index];
		const to = index + by;
		if (moved === undefined || to < 0 || to >= items.length) {
			return;
		}
		const before = items[index - 1]?.id;
		// The API places an item after another; with none before it, at the front.
		const after = items.toSpliced(index, 1)[to - 1]?.id;
		await make({
			apply: (current) => placeAfter(current, moved, after),
			undo: (current) => placeAfter(current, moved, before),
			send: async () =>
				api.playlists.movePlaylistItem(playlistId(), moved.id, after === undefined ? {} : { afterItemId: after }),
			verb: 'moved',
		});
	};

	/** Takes the item at an index off the list `how`, putting it back after the item before it if that is refused. */
	const takingOff =
		({ send, verb }: TakeOff) =>
		async (index: number): Promise<boolean> => {
			const items = pages.items.value;
			const removed = items[index];
			const before = items[index - 1]?.id;
			return (
				removed !== undefined &&
				make({
					apply: (current) => current.filter((item) => item.id !== removed.id),
					undo: (current) => placeAfter(current, removed, before),
					send: async () => unlessGone(async () => send(removed)),
					verb,
				})
			);
		};

	const remove = takingOff({
		send: async (item) => api.playlists.deletePlaylistItem(playlistId(), item.id),
		verb: 'removed',
	});
	// Liked videos follow what the viewer likes: the API refuses their item paths, so a video leaves by being unliked.
	const unlike = takingOff({ send: async (item) => api.engagement.deleteVideoRating(item.videoId), verb: 'unliked' });

	return { problem, busy, move, remove, unlike };
};
