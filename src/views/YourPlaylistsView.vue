<script setup lang="ts">
import { nextTick, shallowRef, useTemplateRef } from 'vue';

import type { Playlist } from '@/api/types';
import ModalDialog from '@/components/ModalDialog.vue';
import PagedList from '@/components/PagedList.vue';
import PlaylistEditor from '@/components/PlaylistEditor.vue';
import PlaylistRow from '@/components/PlaylistRow.vue';
import { useOwnPages } from '@/composables/use-own-pages';
import { mapPage } from '@/composables/use-pages';
import type { DeepReadonly } from '@/lib/deep-readonly';

const heading = useTemplateRef<HTMLHeadingElement>('heading');
const creating = shallowRef(false);
/** Bumped once a playlist is made, so the list is read again from its first page: where it goes is the API's to say. */
const version = shallowRef(0);

/** The playlists the viewer made: Watch Later and Liked Videos are lists of theirs too, with pages of their own. */
const madeByViewer = (playlists: readonly DeepReadonly<Playlist>[]): DeepReadonly<Playlist>[] =>
	playlists.filter((playlist) => playlist.kind === 'user');

const pages = useOwnPages(
	async (api, query) => mapPage(await api.playlists.listPlaylists(query), madeByViewer),
	() => version.value,
);

const created = (): void => {
	creating.value = false;
	version.value += 1;
};

/** An edited playlist takes its place in the list as the API answered it: the pages loaded stay loaded. */
const changed = (playlist: DeepReadonly<Playlist>): void => {
	pages.setItems(pages.items.value.map((item) => (item.id === playlist.id ? playlist : item)));
};

/*
 * A deleted playlist leaves the list, the rest of it as loaded. Its row goes from under the viewer's focus, so focus
 * moves to the page's heading: once the dialog has closed, since closing hands focus back to the button that opened it.
 */
const deleted = async (id: string): Promise<void> => {
	pages.setItems(pages.items.value.filter((item) => item.id !== id));
	await nextTick();
	heading.value?.focus();
};
</script>

<template>
	<section class="your-playlists" aria-labelledby="your-playlists-title">
		<div class="heading-row cluster">
			<h1 id="your-playlists-title" ref="heading" tabindex="-1">Your playlists</h1>
			<button type="button" aria-haspopup="dialog" @click="creating = true">New playlist</button>
		</div>
		<PagedList :pages="pages" noun="playlists">
			<template #item="{ item }">
				<PlaylistRow :playlist="item" @changed="changed" @deleted="deleted(item.id)" />
			</template>
			<template #empty>You have no playlists yet. Make one here, or save a video to one from its page.</template>
		</PagedList>
		<ModalDialog v-model:open="creating" title="New playlist">
			<PlaylistEditor @saved="created" />
			<template #actions>
				<button type="button" class="quiet" @click="creating = false">Cancel</button>
			</template>
		</ModalDialog>
	</section>
</template>

<style scoped>
.your-playlists {
	max-inline-size: var(--list-max-inline);
}

.heading-row {
	justify-content: space-between;
	gap: var(--space-4);
}

/* Focused when a playlist is deleted from under the viewer's focus; it is not a control. */
h1:focus {
	outline: none;
}
</style>
