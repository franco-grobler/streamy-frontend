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
const describedBy = computed((): string | undefined => {
	const ids = [...(hint === undefined ? [] : [hintId]), ...(errors.length === 0 ? [] : [errorId])];
	return ids.length === 0 ? undefined : ids.join(' ');
});

/** What the input and the text area have alike, besides what may be left out. */
const shared = computed(() => ({ id, name: input.name, required: input.optional !== true }));
const invalid = computed(() => (errors.length > 0 ? 'true' : undefined));
</script>

<template>
	<div class="form-field">
		<label class="field-label" :for="id">{{ label }}</label>
		<p v-if="hint" :id="hintId" class="secondary">{{ hint }}</p>
		<textarea
			v-if="input.multiline === true"
			v-model="value"
			class="field"
			rows="4"
			v-bind="shared"
			:maxlength="input.maxlength"
			:aria-invalid="invalid"
			:aria-describedby="describedBy"
		/>
		<input
			v-else
			v-model="value"
			class="field"
			v-bind="shared"
			:maxlength="input.maxlength"
			:aria-invalid="invalid"
			:aria-describedby="describedBy"
			:type="input.type ?? 'text'"
			:autocomplete="input.autocomplete"
			:minlength="input.minlength"
			:pattern="input.pattern"
			:autocapitalize="input.plain === true ? 'none' : undefined"
			:spellcheck="input.plain === true ? false : undefined"
		/>
		<p v-if="errors.length > 0" :id="errorId" class="field-error">{{ errors.join(' ') }}</p>
	</div>
</template>
