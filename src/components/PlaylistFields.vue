<script setup lang="ts">
import SelectField from '@/components/SelectField.vue';
import TextField from '@/components/TextField.vue';
import { PLAYLIST_FIELDS } from '@/lib/fields';
import { type PlaylistVisibility, VISIBILITY_CHOICES } from '@/lib/playlist-visibility';

const { errors } = defineProps<{
	/** What the API said is wrong with each field, by name. */
	errors: Readonly<Record<string, readonly string[]>>;
}>();

const title = defineModel<string>('title', { required: true });
const visibility = defineModel<PlaylistVisibility>('visibility', { required: true });
</script>

<template>
	<TextField v-model="title" label="Title" :input="PLAYLIST_FIELDS.title" :errors="errors['title']" />
	<SelectField v-model="visibility" label="Who can see it" name="visibility" :choices="VISIBILITY_CHOICES" />
</template>
