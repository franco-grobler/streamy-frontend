<script setup lang="ts">
import { shallowRef } from 'vue';

import { isForbidden } from '@/api/api-error';
import { checkComment } from '@/api/credentials';
import type { Comment } from '@/api/types';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useFieldErrors, useSubmission } from '@/composables/use-form';
import { useOwnComments } from '@/composables/use-own-comments';
import { COMMENT_FIELDS } from '@/lib/fields';

const { label, submitLabel, post, editing } = defineProps<{
	/** What the field is for: "Add a comment", "Reply to @coldwaterclub". */
	label: string;
	/** What the button does: "Comment", "Reply". */
	submitLabel: string;
	/** Posts the text; resolves to the comment as the API made it. */
	post: (text: string) => Promise<Comment>;
	/** The text of the comment being edited, when the form edits one rather than posting anew. */
	editing?: string | undefined;
}>();

const emit = defineEmits<{ posted: [comment: Comment] }>();

const own = useOwnComments();
const text = shallowRef(editing ?? '');
const { fields, describe, clear } = useFieldErrors(
	editing === undefined ? 'Your comment could not be posted' : 'Your changes could not be saved',
);

/** A refusal for who is posting or where, said as such; anything else, against the text or above the form. */
const report = (error: unknown): string =>
	editing === undefined && isForbidden(error)
		? 'Comments are turned off on this channel, or you cannot comment here.'
		: describe(error);

const { pending, problem, submit } = useSubmission(async () => {
	clear();
	// Text of nothing but spaces passes the field, and is said against it here rather than sent to be refused.
	const body = { text: text.value.trim() };
	checkComment(body, { text: 'Write something first.' });
	const posted = await post(body.text);
	own.add(posted.authorChannelId);
	text.value = '';
	emit('posted', posted);
}, report);
</script>

<template>
	<SubmitForm
		:label="submitLabel"
		:busy-label="editing === undefined ? 'Posting…' : 'Saving…'"
		:pending="pending"
		:problem="problem"
		@submit="submit"
	>
		<TextField v-model="text" :label="label" :input="COMMENT_FIELDS.text" :errors="fields['text']" />
	</SubmitForm>
</template>
