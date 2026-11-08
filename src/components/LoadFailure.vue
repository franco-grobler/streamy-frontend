<script setup lang="ts">
import { failureMessage } from '@/composables/use-form';

const { what, error } = defineProps<{
	/** What could not be loaded, as the start of a sentence: "Trending videos". */
	what: string;
	/** Why: only a request that never arrived blames the connection. */
	error: unknown;
}>();

const emit = defineEmits<{ retry: [] }>();
</script>

<template>
	<!-- A part of a page that failed, under the page's own heading: what failed, and a way to ask again. -->
	<div class="notice" role="alert">
		<p>{{ failureMessage(`${what} could not be loaded`, error) }}</p>
		<button type="button" @click="emit('retry')">Try again</button>
	</div>
</template>
