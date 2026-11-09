<script setup lang="ts">
const { name, label, hint } = defineProps<{
	/** The name the checkbox goes by in its form. */
	name: string;
	/** What ticking it does, in a few words: "Restricted mode". */
	label: string;
	/** What that means, under the label. */
	hint: string;
}>();

/** Whether it is ticked. */
const checked = defineModel<boolean>({ required: true });
</script>

<template>
	<!-- A setting that explains itself: its words and their hint line up beside the box, read with it as one label. -->
	<label class="check hinted">
		<input v-model="checked" type="checkbox" :name="name" />
		<span class="card-text">
			<span>{{ label }}</span>
			<span class="secondary">{{ hint }}</span>
		</span>
	</label>
</template>

<style scoped>
/* The box lines up with the label's first line, not with the middle of the label and its hint. */
.hinted {
	align-items: baseline;
}
</style>
