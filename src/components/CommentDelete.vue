<script setup lang="ts">
import { useApi } from '@/api/plugin';
import ConfirmDeletion from '@/components/ConfirmDeletion.vue';
import { unlessGone, failureMessage, useDeletion } from '@/composables/use-form';

const { commentId } = defineProps<{ commentId: string }>();

const emit = defineEmits<{ deleted: [] }>();

const api = useApi();

/*
 * The viewer is asked to confirm first: a deleted comment cannot be brought back. One already gone (in another tab, or
 * by a moderator) is what the viewer asked for.
 */
const { asking, pending, problem, submit } = useDeletion(
	(error) => failureMessage('Your comment could not be deleted', error),
	async () => {
		await unlessGone(async () => api.comments.deleteComment(commentId));
		emit('deleted');
	},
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
