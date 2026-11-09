<script setup lang="ts">
import { shallowRef } from 'vue';

import { checkVideoDetails, type VideoField } from '@/api/credentials';
import { useApi } from '@/api/plugin';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import VideoClassFields from '@/components/VideoClassFields.vue';
import { useSavingForm } from '@/composables/use-form';
import { useOwnerOnly, type VideoEditorEmits, type VideoEditorProps } from '@/composables/use-studio-video';
import { VIDEO_FIELDS } from '@/lib/fields';
import { formatTags, parseTags } from '@/lib/video-tags';

const { video } = defineProps<VideoEditorProps>();

const emit = defineEmits<VideoEditorEmits>();

/** What each field the API would refuse outright needs: in practice a title of nothing but spaces. */
const NEEDED: Readonly<Record<VideoField, string>> = { title: 'Enter a title.' };

const api = useApi();
const ownerOnly = useOwnerOnly();
const title = shallowRef(video.title);
const description = shallowRef(video.description ?? '');
const tags = shallowRef(formatTags(video.tags ?? []));
const categoryId = shallowRef(video.categoryId ?? '');
const ageRestricted = shallowRef(video.ageRestricted);

/** The typed details, as they are sent: trimmed. */
const typed = (): { readonly title: string; readonly description: string } => ({
	title: title.value.trim(),
	description: description.value.trim(),
});

const { pending, problem, submit, fields, saved } = useSavingForm(
	'The details could not be saved',
	async () => {
		const updated = await ownerOnly(async () =>
			api.video.updateVideo(video.id, {
				...typed(),
				tags: parseTags(tags.value),
				...(categoryId.value === '' ? {} : { categoryId: categoryId.value }),
				ageRestricted: ageRestricted.value,
			}),
		);
		emit('saved', updated);
	},
	{ checker: checkVideoDetails, needed: NEEDED, request: typed },
);
</script>

<template>
	<section class="details" aria-labelledby="details-title">
		<h2 id="details-title">Details</h2>
		<SubmitForm label="Save details" busy-label="Saving…" :pending="pending" :problem="problem" @submit="submit">
			<TextField v-model="title" label="Title" :input="VIDEO_FIELDS.title" :errors="fields['title']" />
			<TextField
				v-model="description"
				label="Description"
				:input="VIDEO_FIELDS.description"
				:errors="fields['description']"
			/>
			<TextField
				v-model="tags"
				label="Tags"
				hint="Words that help people find it, separated by commas."
				:input="VIDEO_FIELDS.tags"
				:errors="fields['tags']"
			/>
			<VideoClassFields
				v-model:category-id="categoryId"
				v-model:age-restricted="ageRestricted"
				:category-required="video.categoryId !== undefined"
			/>
		</SubmitForm>
		<p v-if="saved" role="status">Details saved.</p>
	</section>
</template>
