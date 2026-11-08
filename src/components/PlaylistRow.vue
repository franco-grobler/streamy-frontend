<script setup lang="ts">
import { shallowRef } from 'vue';
import { RouterLink } from 'vue-router';

import type { Playlist } from '@/api/types';
import DeletePlaylist from '@/components/DeletePlaylist.vue';
import ModalDialog from '@/components/ModalDialog.vue';
import PlaylistEditor from '@/components/PlaylistEditor.vue';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { formatVideos } from '@/lib/format';
import { VISIBILITY_LABELS } from '@/lib/playlist-visibility';
import { RouteName } from '@/router/routes';

const { playlist } = defineProps<{ playlist: DeepReadonly<Playlist> }>();

const emit = defineEmits<{ changed: [playlist: DeepReadonly<Playlist>]; deleted: [] }>();

const editing = shallowRef(false);
const deleting = shallowRef(false);

const saved = (changed: DeepReadonly<Playlist>): void => {
	editing.value = false;
	emit('changed', changed);
};
</script>

<template>
	<div class="playlist-row">
		<div class="about">
			<RouterLink class="card-title plain-link" :to="{ name: RouteName.Playlist, params: { id: playlist.id } }">
				{{ playlist.title }}
			</RouterLink>
			<p class="facts secondary">
				<span>{{ formatVideos(playlist.itemCount) }}</span>
				<span>{{ VISIBILITY_LABELS[playlist.visibility] }}</span>
			</p>
		</div>
		<div class="actions cluster">
			<!-- Each named for its playlist, so a list of them read out says which one each changes. -->
			<button
				type="button"
				class="quiet"
				aria-haspopup="dialog"
				:aria-label="`Edit ${playlist.title}`"
				@click="editing = true"
			>
				Edit
			</button>
			<button
				type="button"
				class="quiet"
				aria-haspopup="dialog"
				:aria-label="`Delete ${playlist.title}`"
				@click="deleting = true"
			>
				Delete
			</button>
		</div>
		<ModalDialog v-model:open="editing" :title="`Edit “${playlist.title}”`">
			<PlaylistEditor :playlist="playlist" @saved="saved" />
			<template #actions>
				<button type="button" class="quiet" @click="editing = false">Cancel</button>
			</template>
		</ModalDialog>
		<DeletePlaylist v-model:open="deleting" :playlist="playlist" @deleted="emit('deleted')" />
	</div>
</template>

<style scoped>
.playlist-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: var(--space-2) var(--space-4);
}

.about {
	display: grid;
	gap: var(--space-1);
}

.actions {
	gap: var(--space-4);
}
</style>
