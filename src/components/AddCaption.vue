<script setup lang="ts">
import { shallowRef, useId, useTemplateRef } from 'vue';

import { checkCaption } from '@/api/credentials';
import { useApi } from '@/api/plugin';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useFieldErrors, useSubmission } from '@/composables/use-form';
import { useOwnerOnly } from '@/composables/use-studio-video';
import { captionProblem, sendCaptionFile } from '@/lib/caption-files';
import { CAPTION_FIELDS, CAPTION_NEEDS } from '@/lib/fields';

const { videoId } = defineProps<{
	/** The video to add a track to. */
	videoId: string;
}>();

const emit = defineEmits<{ added: [] }>();

const api = useApi();
const ownerOnly = useOwnerOnly();
const language = shallowRef('');
const label = shallowRef('');
const fileId = useId();
const input = useTemplateRef<HTMLInputElement>('file');
/** Renders the file field anew once its file is added, so the form no longer holds it. */
const fieldKey = shallowRef(0);
const { fields, describe, clear } = useFieldErrors('The track could not be saved');

/** The typed fields, as they are sent: trimmed. */
const typed = (): { readonly language: string; readonly label: string } => ({
	language: language.value.trim(),
	label: label.value.trim(),
});

/** Sends `file` to storage, then adds it as the typed track. */
const add = async (file: Readonly<File>): Promise<void> => {
	const track = typed();
	await ownerOnly(async () => {
		const objectKey = await sendCaptionFile(api, { videoId, language: track.language }, file);
		await api.video.createCaption(videoId, {
			language: track.language,
			objectKey,
			...(track.label === '' ? {} : { label: track.label }),
		});
	});
};

const { pending, problem, submit } = useSubmission(
	async () => {
		clear();
		const file = input.value?.files?.item(0);
		if (!file) {
			return;
		}
		await add(file);
		language.value = '';
		label.value = '';
		fieldKey.value += 1;
		emit('added');
	},
	(error: unknown) => captionProblem(error, describe),
	{ checker: checkCaption, needed: CAPTION_NEEDS, request: typed },
);
</script>

<template>
	<SubmitForm label="Add track" busy-label="Adding the track…" :pending="pending" :problem="problem" @submit="submit">
		<h3>Add a track</h3>
		<TextField
			v-model="language"
			label="Language"
			hint="Its language tag, such as en for English or pt-BR for Brazilian Portuguese."
			:input="CAPTION_FIELDS.language"
			:errors="fields['language']"
		/>
		<TextField
			v-model="label"
			label="Name"
			hint="What viewers pick it by, such as English (SDH). Leave it empty to show the language."
			:input="CAPTION_FIELDS.label"
			:errors="fields['label']"
		/>
		<div class="form-field">
			<label class="field-label" :for="fileId">WebVTT file</label>
			<input
				:id="fileId"
				:key="fieldKey"
				ref="file"
				class="field"
				name="track"
				type="file"
				accept=".vtt,text/vtt"
				required
			/>
		</div>
	</SubmitForm>
</template>
