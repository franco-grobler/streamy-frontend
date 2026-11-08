<script setup lang="ts" generic="TValue extends string">
import { useId } from 'vue';

const { label, name, choices } = defineProps<{
	/** What the field is for, shown above it. */
	label: string;
	name: string;
	choices: readonly { readonly value: TValue; readonly label: string }[];
}>();

const value = defineModel<TValue>({ required: true });
const id = useId();
</script>

<template>
	<div class="select-field">
		<label class="label" :for="id">{{ label }}</label>
		<select :id="id" v-model="value" class="field" :name="name">
			<option v-for="choice in choices" :key="choice.value" :value="choice.value">{{ choice.label }}</option>
		</select>
	</div>
</template>

<style scoped>
.select-field {
	display: grid;
	gap: var(--space-1);
	justify-items: start;
}

.label {
	font-weight: var(--weight-semibold);
}
</style>
