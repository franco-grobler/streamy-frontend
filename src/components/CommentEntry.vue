<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue';

import { useApi } from '@/api/plugin';
import type { Comment } from '@/api/types';
import type { CommentProps } from '@/components/comment-props';
import CommentActions from '@/components/CommentActions.vue';
import CommentForm from '@/components/CommentForm.vue';
import CommentItem from '@/components/CommentItem.vue';
import { useOwnComments } from '@/composables/use-own-comments';

const { comment, now, replyingTo } = defineProps<CommentProps>();

const emit = defineEmits<{
	/** The viewer asked to answer the comment. */
	reply: [];
}>();

const api = useApi();
const ownChannelId = useOwnComments();

/** The comment as the viewer last left it, edited or deleted, over the one given. */
const changed = shallowRef<Comment>();
const shown = computed(() => changed.value ?? comment);
const editing = shallowRef(false);
const editor = useTemplateRef('editor');
const actions = useTemplateRef('actions');

/** Opens the comment for editing, focus going to its text. */
const startEditing = async (): Promise<void> => {
	editing.value = true;
	await nextTick();
	editor.value?.querySelector('textarea')?.focus();
};

/** Closes the editing form, saved or not, focus going back to the Edit button that opened it. */
const stopEditing = async (): Promise<void> => {
	editing.value = false;
	await nextTick();
	actions.value?.focusEdit();
};

const save = async (text: string): Promise<Comment> => api.comments.updateComment(comment.id, { text });

/** Takes the edit the API saved, keeping the author it already had: the API may answer without one. */
const onSaved = async (saved: Comment): Promise<void> => {
	changed.value = { ...shown.value, ...saved };
	await stopEditing();
};
</script>

<template>
	<CommentItem :comment="shown" :now="now" :replying-to="replyingTo">
		<template v-if="editing" #text>
			<div ref="editor" class="editor" @keydown.esc="stopEditing">
				<CommentForm
					label="Edit your comment"
					submit-label="Save"
					:editing="shown.text"
					:post="save"
					@posted="onSaved"
				/>
				<button type="button" class="quiet cancel" @click="stopEditing">Cancel</button>
			</div>
		</template>
		<template v-if="shown.state !== 'deleted' && !editing" #actions>
			<CommentActions
				ref="actions"
				:comment="shown"
				:own="shown.authorChannelId === ownChannelId"
				@reply="emit('reply')"
				@edit="startEditing"
				@deleted="changed = { ...shown, state: 'deleted' }"
			/>
		</template>
	</CommentItem>
</template>

<style scoped>
/* The form and its Cancel button lay out as the text they stand in for. */
.editor {
	display: contents;
}

.cancel {
	justify-self: start;
}
</style>
