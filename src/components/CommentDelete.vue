<script setup lang="ts">
import { shallowRef } from 'vue';

import { isNotFound } from '@/api/api-error';
import { useApi } from '@/api/plugin';
import ConfirmDeletion from '@/components/ConfirmDeletion.vue';
import { failureMessage, useSubmission } from '@/composables/use-form';

const { commentId } = defineProps<{ commentId: string }>();

const emit = defineEmits<{ deleted: [] }>();

const api = useApi();
/** Whether the viewer is being asked to confirm: a deleted comment cannot be brought back. */
const asking = shallowRef(false);

const { pending, problem, submit } = useSubmission(
	async () => {
		try {
			await api.comments.deleteComment(commentId);
		} catch (error) {
			// Not found: already deleted, in another tab or by a moderator, which is what the viewer asked for.
			if (!isNotFound(error)) {
				throw error;
			}
		}
		asking.value = false;
		emit('deleted');
	},
	(failure: unknown) => failureMessage('Your comment could not be deleted', failure),
);
</script>

<template>
	<button type="button" class="quiet delete" aria-haspopup="dialog" @click="asking = true">Delete</button>
	<ConfirmDeletion
		v-model:open="asking"
		title="Delete your comment?"
		confirm-label="Delete comment"
		:pending="pending"
		:problem="problem"
		@confirm="submit"
	>
		<p>It cannot be brought back. Replies to it stay, under “This comment was deleted.”</p>
	</ConfirmDeletion>
</template>
