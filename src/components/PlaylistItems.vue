<script setup lang="ts">
import { nextTick } from 'vue';

import { useApi } from '@/api/plugin';
import type { PlaylistPage } from '@/api/types';
import PagedList from '@/components/PagedList.vue';
import PlaylistEntry from '@/components/PlaylistEntry.vue';
import PlaylistEntryControls from '@/components/PlaylistEntryControls.vue';
import { usePages } from '@/composables/use-pages';
import { usePlaylistEditing } from '@/composables/use-playlist-editing';

const { playlistId, firstPage, editable, unlikable } = defineProps<{
	playlistId: string;
	/** The first page, which came with the playlist itself. */
	firstPage: PlaylistPage;
	/** The viewer's own playlist: its items can be moved and removed. */
	editable?: boolean;
	/** Liked videos: each can be unliked, which takes it off the list, but none can be moved. */
	unlikable?: boolean;
}>();

const emit = defineEmits<{ removed: [] }>();

defineSlots<{
	/** What to say when the list has no videos; "This playlist has no videos yet." by default. */
	empty?: () => unknown;
}>();

const api = useApi();
const pages = usePages(
	async (query) => (query.cursor === undefined ? firstPage : api.playlists.listPlaylistItems(playlistId, query)),
	() => playlistId,
);
const { problem, busy, move, remove, unlike } = usePlaylistEditing(() => playlistId, pages);
const now = new Date();

/** Focus goes to the control `id`, once the list shows the change: moving an item takes its controls out and back. */
const focusOn = async (id: string): Promise<void> => {
	await nextTick();
	document.querySelector<HTMLElement>(`#${id}`)?.focus();
};

const moveItem = async (itemId: string, index: number, by: -1 | 1): Promise<void> => {
	await move(index, by);
	await focusOn(`${by === -1 ? 'up' : 'down'}-${itemId}`);
};

const removeItem = async (index: number): Promise<void> => {
	const gone = await (unlikable ? unlike(index) : remove(index));
	const items = pages.items.value;
	// Focus goes back to an item that stayed; once it has gone, to the one that took its place, or else the one before it.
	const focused = gone ? (items[index] ?? items[index - 1]) : items[index];
	if (gone) {
		emit('removed');
	}
	if (focused !== undefined) {
		await focusOn(`remove-${focused.id}`);
	}
};
</script>

<template>
	<p v-if="problem" class="form-problem" role="alert">{{ problem }}</p>
	<PagedList :pages="pages" noun="videos">
		<template #item="{ item, index }">
			<div class="entry">
				<PlaylistEntry :item="item" :position="index + 1" :playlist-id="playlistId" :now="now" />
				<PlaylistEntryControls
					v-if="editable || unlikable"
					class="controls"
					:item-id="item.id"
					:position="index + 1"
					:first="index === 0"
					:last="index === pages.items.value.length - 1"
					:busy="busy"
					:unlike="unlikable"
					@move="(by) => moveItem(item.id, index, by)"
					@remove="removeItem(index)"
				/>
			</div>
		</template>
		<template #empty>
			<slot name="empty">This playlist has no videos yet.</slot>
		</template>
	</PagedList>
</template>

<style scoped>
.entry {
	display: grid;
	gap: var(--space-1);
}

/* Under the video, lined up with it past the position column. */
.controls {
	margin-inline-start: var(--comment-indent);
}
</style>
