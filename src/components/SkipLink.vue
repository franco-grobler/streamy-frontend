<script setup lang="ts">
const { target } = defineProps<{
	/** The id of the element the link skips to. */
	target: string;
}>();
</script>

<template>
	<a class="skip-link" :href="`#${target}`">Skip to content</a>
</template>

<style scoped>
.skip-link {
	position: absolute;
	inset-block-start: var(--space-2);
	inset-inline-start: var(--space-2);
	z-index: var(--z-toast);
	padding-block: var(--space-2);
	padding-inline: var(--space-4);
	border-radius: var(--radius-control);
	background-color: var(--color-accent);
	color: var(--color-on-accent);
	font-weight: var(--weight-semibold);
	translate: 0 calc(-100% - var(--space-4));
}

.skip-link:focus-visible {
	translate: 0;
}
</style>
