<script lang="ts">
/** The class chosen here, as createVideo and updateVideo take it: the category, unless none is, and the age box. */
export const videoClass = (
	categoryId: string,
	ageRestricted: boolean,
): { readonly categoryId?: string; readonly ageRestricted: boolean } => ({
	...(categoryId === '' ? {} : { categoryId }),
	ageRestricted,
});
</script>

<script setup lang="ts">
import CategorySelect from '@/components/CategorySelect.vue';
import HintedCheck from '@/components/HintedCheck.vue';

const { categoryRequired = false } = defineProps<{
	/** Whether a category must be chosen: once a video has one, the API can change it but not take it away. */
	categoryRequired?: boolean;
}>();

/** The chosen category's id; empty for none. */
const categoryId = defineModel<string>('categoryId', { required: true });
/** Whether the video is marked age-restricted. */
const ageRestricted = defineModel<boolean>('ageRestricted', { required: true });
</script>

<template>
	<!-- How a video is classed, for the upload and the details forms alike: its category, and who it is for. -->
	<CategorySelect v-model="categoryId" :required="categoryRequired" />
	<HintedCheck
		v-model="ageRestricted"
		name="ageRestricted"
		label="Age-restricted"
		hint="Hidden from signed-in viewers who have restricted mode on: it isn't listed or announced to them, and they can't open it."
	/>
</template>
