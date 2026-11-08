<script setup lang="ts">
import { isNotFound } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import type { Playlist } from '@/api/types';
import ConfirmDeletion from '@/components/ConfirmDeletion.vue';
import { failureMessage, useSubmission } from '@/composables/use-form';
import type { DeepReadonly } from '@/lib/deep-readonly';

const { playlist } = defineProps<{ playlist: DeepReadonly<Playlist> }>();

/** Whether the confirmation is open. */
const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{ deleted: [] }>();

const api = useApi();
const { pending, problem, submit } = useSubmission(
	async () => {
		try {
			await api.playlists.deletePlaylist(playlist.id);
		} catch (error) {
			// Already gone (deleted in another tab, say) is what was asked for.
			if (!isNotFound(error)) {
				throw error;
			}
		}
		open.value = false;
		emit('deleted');
	},
	(cause) => failureMessage('The playlist could not be deleted', cause),
);
</script>

<template>
	<ConfirmDeletion
		v-model:open="open"
		:title="`Delete “${playlist.title}”?`"
		confirm-label="Delete playlist"
		:pending="pending"
		:problem="problem"
		@confirm="submit"
	>
		<p>The videos stay on Streamy: only this list of them goes, and it cannot be brought back.</p>
	</ConfirmDeletion>
</template>
