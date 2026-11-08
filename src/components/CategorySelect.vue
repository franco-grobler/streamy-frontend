<script setup lang="ts">
import { computed } from 'vue';

import { useApi } from '@/api/plugin';
import SelectField from '@/components/SelectField.vue';
import { useAsync } from '@/composables/use-async';

const { required = false } = defineProps<{
	/** Whether a category must be chosen: once a video has one, the API can change it but not take it away. */
	required?: boolean;
}>();

/** The chosen category's id; empty for none. */
const categoryId = defineModel<string>({ required: true });

const api = useApi();
// The categories are a nicety: if they cannot be loaded, the video keeps the category it has, or goes without one.
const { state: categories } = useAsync(async () => api.video.listCategories());

// None first, unless the video must keep a category.
const choices = computed(() => [
	...(required ? [] : [{ value: '', label: 'None' }]),
	...(categories.value.status === 'ready'
		? categories.value.data.items.map(({ id, name }) => ({ value: id, label: name }))
		: []),
]);
</script>

<template>
	<SelectField v-model="categoryId" label="Category" name="category" :choices="choices" />
</template>
