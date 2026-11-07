<script setup lang="ts">
const { label, busyLabel, pending, problem } = defineProps<{
	/** What the button does, such as "Sign in". */
	label: string;
	/** What the button says while the form is being sent, such as "Signing in…". */
	busyLabel: string;
	pending: boolean;
	/** What went wrong with the form as a whole, said above its fields. */
	problem?: string | undefined;
}>();

const emit = defineEmits<{ submit: [] }>();
</script>

<template>
	<form class="form" @submit.prevent="emit('submit')">
		<p v-if="problem" class="form-problem" role="alert">{{ problem }}</p>
		<slot />
		<button type="submit" :aria-disabled="pending">{{ pending ? busyLabel : label }}</button>
	</form>
</template>
