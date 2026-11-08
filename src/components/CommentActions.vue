<script setup lang="ts">
import { useTemplateRef } from 'vue';

import type { Comment } from '@/api/types';
import CommentDelete from '@/components/CommentDelete.vue';
import CommentRating from '@/components/CommentRating.vue';
import CommentReport from '@/components/CommentReport.vue';

const { comment, own } = defineProps<{
	comment: Comment;
	/** Whether the viewer wrote the comment, so may edit or delete it rather than report it. */
	own: boolean;
}>();

const emit = defineEmits<{
	/** The viewer asked to answer the comment. */
	reply: [];
	/** The viewer asked to edit their comment. */
	edit: [];
	/** The viewer deleted their comment. */
	deleted: [];
}>();

const editButton = useTemplateRef('edit');

defineExpose({
	/** Puts focus back on the Edit button, once the viewer is done editing. */
	focusEdit: (): void => {
		editButton.value?.focus();
	},
});
</script>

<template>
	<div class="comment-actions cluster">
		<CommentRating :comment="comment" />
		<button type="button" class="quiet reply" @click="emit('reply')">Reply</button>
		<template v-if="own">
			<button ref="edit" type="button" class="quiet edit" @click="emit('edit')">Edit</button>
			<CommentDelete :comment-id="comment.id" @deleted="emit('deleted')" />
		</template>
		<CommentReport v-else :comment="comment" />
	</div>
</template>

<style scoped>
.comment-actions {
	gap: var(--space-2) var(--space-4);
}
</style>
