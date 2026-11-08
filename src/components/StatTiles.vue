<script setup lang="ts">
import type { Figure } from '@/lib/report-figures';

const { figures } = defineProps<{
	/** The headline figures, in the order they read. */
	figures: readonly Figure[];
}>();
</script>

<template>
	<dl class="tiles">
		<div v-for="figure in figures" :key="figure.name" class="tile">
			<dt class="secondary">{{ figure.name }}</dt>
			<dd class="figure">{{ figure.value }}</dd>
		</div>
	</dl>
</template>

<style scoped>
.tiles {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--row-thumbnail-inline)), 1fr));
	gap: var(--space-6);
}

.tile {
	display: grid;
	gap: var(--space-1);
}

.figure {
	margin: 0;
	font-size: var(--text-2xl);
	font-weight: var(--weight-semibold);
}
</style>
