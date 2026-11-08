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

/** What the field's control has, whether it is a line or a textarea. */
const attributes = computed(() => ({
	id,
	class: 'field',
	name: input.name,
	autocomplete: input.autocomplete,
	minlength: input.minlength,
	maxlength: input.maxlength,
	autocapitalize: input.plain === true ? 'none' : undefined,
	spellcheck: input.plain === true ? false : undefined,
	'aria-invalid': errors.length > 0 ? ('true' as const) : undefined,
	'aria-describedby': describedBy.value,
	required: input.optional !== true,
}));
</script>

<template>
	<div class="form-field">
		<label class="field-label" :for="id">{{ label }}</label>
		<p v-if="hint" :id="hintId" class="secondary">{{ hint }}</p>
		<!-- A field of more than one line is a textarea; any other, an input of its type. -->
		<textarea v-if="input.lines !== undefined" v-model="value" v-bind="attributes" :rows="input.lines" />
		<input v-else v-model="value" v-bind="attributes" :type="input.type ?? 'text'" :pattern="input.pattern" />
		<p v-if="errors.length > 0" :id="errorId" class="field-error">{{ errors.join(' ') }}</p>
	</div>
</template>
