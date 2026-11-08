<script setup lang="ts">
import { useApi } from '@/api/plugin';
import type { PlaylistItem } from '@/api/types';
import PlaylistEntry from '@/components/PlaylistEntry.vue';
import RemoveButton from '@/components/RemoveButton.vue';
import { useRemoval } from '@/composables/use-removal';
import type { DeepReadonly } from '@/lib/deep-readonly';

const { item, position, playlistId, list, now } = defineProps<{
	item: DeepReadonly<PlaylistItem>;
	/** Where the video is in the list, from 1. */
	position: number;
	/** The list's own playlist, which the video is then watched within. */
	playlistId: string;
	/** Which of the viewer's lists it is on: taken off Watch later, or off liked videos by unliking it. */
	list: 'liked' | 'watch-later';
	now: Date;
}>();

/** How the video is taken off each list, and how that is put to the viewer. */
const OFF = {
	liked: {
		words: { ask: 'Unlike', done: 'Unliked', failed: 'It could not be unliked' },
		done: 'Removed from your liked videos.',
	},
	'watch-later': {
		words: { ask: 'Remove', done: 'Removed', failed: 'It could not be removed' },
		done: 'Removed from Watch later.',
	},
} as const;

const api = useApi();
const removal = useRemoval(async () =>
	list === 'liked' ? api.engagement.deleteVideoRating(item.videoId) : api.playlists.removeFromWatchLater(item.videoId),
);
</script>

<template>
	<div class="saved-video">
		<p v-if="removal.state.value === 'removed'" class="removed secondary" role="status">{{ OFF[list].done }}</p>
		<PlaylistEntry v-else :item="item" :position="position" :playlist-id="playlistId" :now="now" />
		<p class="cluster secondary">
			<RemoveButton :removal="removal" :words="OFF[list].words" />
		</p>
	</div>
</template>

<style scoped>
.saved-video {
	display: grid;
	gap: var(--space-2);
}

.removed,
.saved-video .cluster {
	gap: var(--space-4);
	padding-inline-start: var(--comment-indent);
}
</style>
