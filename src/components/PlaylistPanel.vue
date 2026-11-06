<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import type { Playlist, PlaylistItem } from '@/api/types';
import PlaylistEntry from '@/components/PlaylistEntry.vue';
import type { DeepReadonly } from '@/lib/deep-readonly';
import type { PlaylistPlace } from '@/lib/playlist-place';
import { watchLocation } from '@/router/locations';
import { RouteName } from '@/router/routes';

const { playlist, items, place } = defineProps<{
	playlist: Playlist;
	items: readonly DeepReadonly<PlaylistItem>[];
	/** Where the video being watched is in the playlist. */
	place: PlaylistPlace;
}>();

/** How many entries show before the current one, so it is seen in its context rather than at the top. */
const BEFORE = 2;
/** How many entries show at most: each fetches its own video, so the whole of a long playlist is not shown here. */
const SHOWN = 10;

const start = computed(() => Math.max(0, place.index - BEFORE));
const shown = computed(() => items.slice(start.value, start.value + SHOWN));
const now = new Date();
</script>

<template>
	<section class="playlist-panel well" aria-labelledby="playlist-panel-title">
		<header class="heading">
			<h2 id="playlist-panel-title" class="name">
				<RouterLink :to="{ name: RouteName.Playlist, params: { id: playlist.id } }">{{ playlist.title }}</RouterLink>
			</h2>
			<p class="secondary">{{ place.index + 1 }} of {{ items.length }}</p>
			<nav class="steps" aria-label="Playlist">
				<RouterLink v-if="place.previous" class="control" :to="watchLocation(place.previous.videoId, playlist.id)">
					Previous
				</RouterLink>
				<RouterLink v-if="place.next" class="control" :to="watchLocation(place.next.videoId, playlist.id)">
					Next
				</RouterLink>
			</nav>
		</header>
		<ol class="entries" role="list">
			<li
				v-for="(item, offset) in shown"
				:key="item.id"
				:class="{ current: start + offset === place.index }"
				:aria-current="start + offset === place.index ? 'true' : undefined"
			>
				<PlaylistEntry :item="item" :position="start + offset + 1" :playlist-id="playlist.id" :now="now" />
			</li>
		</ol>
	</section>
</template>

<style scoped>
.playlist-panel {
	display: grid;
	gap: var(--space-4);
	padding: var(--space-4);
}

.heading {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: var(--space-2) var(--space-4);
}

/* The playlist's name has a line of its own: titles run long, and the buttons need their room beside the place. */
.name {
	flex-basis: 100%;
	font-size: var(--text-lg);
}

.steps {
	display: flex;
	gap: var(--space-2);
	margin-inline-start: auto;
}

/*
 * About three entries, the rest a scroll away: under the player, a longer list would push the video's title out of view.
 * The current entry is the third shown, so it is in view without scrolling.
 */
.entries {
	display: grid;
	overflow-y: auto;
	gap: var(--space-3);
	max-block-size: var(--playlist-entries-max-block);
}

/* The video being watched, marked in the list beside its neighbours. */
.current {
	border-radius: var(--radius-media);
	outline: var(--border-width) solid var(--color-accent);
	outline-offset: var(--space-1);
}
</style>
