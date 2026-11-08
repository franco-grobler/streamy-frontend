<script setup lang="ts">
import { computed } from 'vue';

import { failureMessage } from '@/composables/use-form';
import type { Removal, RemovalWords } from '@/composables/use-removal';

const { removal, words = { ask: 'Remove', done: 'Removed', failed: 'It could not be removed' } } = defineProps<{
	/** The removal the button asks for, as useRemoval tracks it. */
	removal: Removal;
	/** How it is put to the viewer; "Remove" by default. */
	words?: RemovalWords;
}>();

const state = computed(() => removal.state.value);
</script>

<template>
	<!-- The button stays the same element through its states, so keyboard focus stays on it once it is done. -->
	<button
		type="button"
		class="quiet"
		:aria-disabled="state === 'removing' || state === 'removed'"
		@click="removal.request"
	>
		{{ state === 'removed' ? words.done : words.ask }}
	</button>
	<span v-if="state === 'failed'" role="alert">{{ failureMessage(words.failed, removal.error.value) }}</span>
</template>
