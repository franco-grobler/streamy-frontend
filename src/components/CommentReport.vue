<script setup lang="ts">
import { nextTick, shallowRef, useId, useTemplateRef } from 'vue';

import { useApi } from '@/api/plugin';
import type { Comment } from '@/api/types';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { failureMessage, useSubmission } from '@/composables/use-form';
import { useSignInFirst } from '@/composables/use-sign-in-first';
import { REPORT_FIELDS } from '@/lib/fields';

const { comment } = defineProps<{ comment: Comment }>();

type Reason = 'spam' | 'harassment' | 'hate-speech' | 'misinformation' | 'sexual-content' | 'violence' | 'other';

/** The reasons the API takes, in the viewer's words. */
const REASONS: readonly (readonly [Reason, string])[] = [
	['spam', 'Spam or misleading'],
	['harassment', 'Harassment or bullying'],
	['hate-speech', 'Hate speech'],
	['misinformation', 'Misinformation'],
	['sexual-content', 'Sexual content'],
	['violence', 'Violence'],
	['other', 'Something else'],
];

const api = useApi();
const signInFirst = useSignInFirst();
const legendId = useId();

const open = shallowRef(false);
const reported = shallowRef(false);
const reasons = useTemplateRef('reasons');
const confirmation = useTemplateRef('confirmation');
const reason = shallowRef<Reason>('spam');
const detail = shallowRef('');

const { pending, problem, submit } = useSubmission(
	async () => {
		const said = detail.value.trim();
		await api.comments.reportComment(
			comment.id,
			said === '' ? { reason: reason.value } : { reason: reason.value, detail: said },
		);
		open.value = false;
		reported.value = true;
		// The form, and the button that sent it, are gone: focus goes to what took their place.
		await nextTick();
		confirmation.value?.focus();
	},
	// Reporting again is no error: the API takes a repeat as it took the first (202), counting the reporter once.
	(failure: unknown) => failureMessage('Your report could not be sent', failure),
);

/** Opens the form, focus going to its first reason, or closes it. */
const start = async (): Promise<void> => {
	if (!signInFirst()) {
		return;
	}
	open.value = !open.value;
	await nextTick();
	reasons.value?.querySelector('input')?.focus();
};
</script>

<template>
	<div class="comment-report">
		<p v-if="reported" ref="confirmation" class="secondary" role="status" tabindex="-1">
			Reported. The channel and Streamy will look at it.
		</p>
		<button v-else type="button" class="quiet report" :aria-expanded="open" @click="start">Report</button>
		<SubmitForm
			v-if="open"
			class="report-form"
			label="Send report"
			busy-label="Sending…"
			:pending="pending"
			:problem="problem"
			@submit="submit"
		>
			<fieldset ref="reasons" class="reasons" :aria-labelledby="legendId">
				<legend :id="legendId">Why are you reporting this comment?</legend>
				<label v-for="[value, words] in REASONS" :key="value" class="check">
					<input v-model="reason" type="radio" name="reason" :value="value" />
					{{ words }}
				</label>
			</fieldset>
			<TextField v-model="detail" label="Anything else (optional)" :input="REPORT_FIELDS.detail" />
		</SubmitForm>
	</div>
</template>

<style scoped>
/* The button, and what it says once sent, sit in the row of actions; the form takes a line of its own below them. */
.comment-report {
	display: contents;
}

.report-form {
	flex-basis: 100%;
}

.reasons {
	display: grid;
	gap: var(--space-1);
	padding: 0;
	border: 0;
}
</style>
