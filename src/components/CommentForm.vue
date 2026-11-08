<script setup lang="ts">
import { shallowRef } from 'vue';

import { isForbidden } from '@/api/api-error';
import { checkComment } from '@/api/credentials';
import type { Comment } from '@/api/types';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useFieldErrors, useSubmission } from '@/composables/use-form';
import { COMMENT_FIELDS } from '@/lib/fields';

const { label, submitLabel, post } = defineProps<{
	/** What the field is for: "Add a comment", "Reply to @coldwaterclub". */
	label: string;
	/** What the button does: "Comment", "Reply". */
	submitLabel: string;
	/** Posts the text; resolves to the comment as the API made it. */
	post: (text: string) => Promise<Comment>;
}>();

const emit = defineEmits<{ posted: [comment: Comment] }>();

const text = shallowRef('');
const { fields, describe, clear } = useFieldErrors('Your comment could not be posted');

/** A refusal for who is posting or where, said as such; anything else, against the text or above the form. */
const report = (error: unknown): string =>
	isForbidden(error) ? 'Comments are turned off on this channel, or you cannot comment here.' : describe(error);

const { pending, problem, submit } = useSubmission(async () => {
	clear();
	// Text of nothing but spaces passes the field, and is said against it here rather than sent to be refused.
	const body = { text: text.value.trim() };
	checkComment(body, { text: 'Write something first.' });
	const posted = await post(body.text);
	text.value = '';
	emit('posted', posted);
}, report);
</script>

<template>
	<SubmitForm :label="submitLabel" busy-label="Posting…" :pending="pending" :problem="problem" @submit="submit">
		<TextField v-model="text" :label="label" :input="COMMENT_FIELDS.text" :errors="fields['text']" />
	</SubmitForm>
</template>
