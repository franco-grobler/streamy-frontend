<script setup lang="ts">
import { shallowRef, useId, useTemplateRef } from 'vue';

import { checkNewVideo, type VideoField } from '@/api/credentials';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import VideoClassFields from '@/components/VideoClassFields.vue';
import { useFieldErrors } from '@/composables/use-form';
import type { NewUpload } from '@/composables/use-video-upload';
import { VIDEO_FIELDS } from '@/lib/fields';

const { pending, problem } = defineProps<{
	/** Whether the draft is being created: the button says so, and pressing it again does nothing. */
	pending: boolean;
	/** Why the video could not be created, said above the form. */
	problem?: string | undefined;
}>();

/** What each field the API would refuse outright needs: in practice a title of nothing but spaces. */
const NEEDED: Readonly<Record<VideoField, string>> = { title: 'Enter a title.' };

const emit = defineEmits<{ upload: [upload: NewUpload] }>();

const fileId = useId();
const input = useTemplateRef<HTMLInputElement>('file');
const file = shallowRef<File>();
const title = shallowRef('');
const categoryId = shallowRef('');
const ageRestricted = shallowRef(false);

/** Takes the chosen file, and its name without the extension as the title, unless one has been typed. */
const choose = (): void => {
	const chosen = input.value?.files?.item(0) ?? undefined;
	file.value = chosen;
	if (chosen !== undefined && title.value === '') {
		title.value = chosen.name.replace(/\.[^.]+$/u, '');
	}
};

const { fields, describe, clear } = useFieldErrors('The video could not be created');
/** What the check before sending found wrong, summed up above the form. */
const checked = shallowRef<string>();

/** Hands the file and its details on to be uploaded, once they are what the API takes; says what is not, otherwise. */
const upload = (): void => {
	clear();
	checked.value = undefined;
	const details = { title: title.value.trim() };
	try {
		checkNewVideo(details, NEEDED);
	} catch (error) {
		checked.value = describe(error);
		return;
	}
	if (file.value !== undefined) {
		emit('upload', {
			file: file.value,
			...details,
			...(categoryId.value === '' ? {} : { categoryId: categoryId.value }),
			ageRestricted: ageRestricted.value,
		});
	}
};
</script>

<template>
	<SubmitForm label="Upload" busy-label="Uploading…" :pending="pending" :problem="checked ?? problem" @submit="upload">
		<div class="form-field">
			<label class="field-label" :for="fileId">Video file</label>
			<input :id="fileId" ref="file" class="field" name="file" type="file" accept="video/*" required @change="choose" />
		</div>
		<TextField v-model="title" label="Title" :input="VIDEO_FIELDS.title" :errors="fields['title']" />
		<VideoClassFields v-model:category-id="categoryId" v-model:age-restricted="ageRestricted" />
	</SubmitForm>
</template>
