<script setup lang="ts">
const { title, empty } = defineProps<{
	/** The chart's name, as its caption. */
	title: string;
	/** Whether there is nothing to draw: the chart says so instead. */
	empty: boolean;
}>();
</script>

<template>
	<figure class="chart-figure">
		<figcaption class="chart-title">{{ title }}</figcaption>
		<p v-if="empty" class="secondary">Nothing to show for this period yet.</p>
		<slot v-else />
	</figure>
</template>

<style scoped>
.chart-figure {
	display: grid;
	gap: var(--space-3);
}

.chart-title {
	font-weight: var(--weight-semibold);
}
</style>
