<script setup lang="ts">
import { computed, useId } from 'vue';

import type { FieldInput } from '@/lib/fields';

const {
	label,
	input,
	errors = [],
	hint,
} = defineProps<{
	/** What the field is for, shown above it. */
	label: string;
	input: FieldInput;
	/** What the API said is wrong with the value, if anything. */
	errors?: readonly string[] | undefined;
	/** A note on what the field takes, such as how long a password must be. */
	hint?: string | undefined;
}>();

const value = defineModel<string>({ required: true });

const id = useId();
const hintId = `${id}-hint`;
const errorId = `${id}-error`;
const describedBy = computed(() => {
	const ids = [...(hint === undefined ? [] : [hintId]), ...(errors.length === 0 ? [] : [errorId])];
	return ids.length === 0 ? undefined : ids.join(' ');
});
</script>

<template>
	<div class="text-field">
		<label class="label" :for="id">{{ label }}</label>
		<p v-if="hint" :id="hintId" class="secondary">{{ hint }}</p>
		<input
			:id="id"
			v-model="value"
			class="field"
			:name="input.name"
			:type="input.type ?? 'text'"
			:autocomplete="input.autocomplete"
			:minlength="input.minlength"
			:maxlength="input.maxlength"
			:pattern="input.pattern"
			:autocapitalize="input.plain === true ? 'none' : undefined"
			:spellcheck="input.plain === true ? false : undefined"
			:aria-invalid="errors.length > 0 ? 'true' : undefined"
			:aria-describedby="describedBy"
			required
		/>
		<p v-if="errors.length > 0" :id="errorId" class="field-error">{{ errors.join(' ') }}</p>
	</div>
</template>

<style scoped>
.text-field {
	display: grid;
	gap: var(--space-1);
}

.label {
	font-weight: var(--weight-semibold);
}

.field-error {
	color: var(--color-danger);
}
</style>
