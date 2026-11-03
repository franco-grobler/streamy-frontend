<script setup lang="ts">
const { target } = defineProps<{
	/** The id of the element the link skips to. */
	target: string;
}>();
</script>

<template>
	<a class="skip-link control" :href="`#${target}`">Skip to content</a>
</template>

<style scoped>
.skip-link {
	position: absolute;
	inset-block-start: var(--space-2);
	inset-inline-start: var(--space-2);
	z-index: var(--z-toast);
	text-decoration: none;
	translate: 0 calc(-100% - var(--space-4));
}

.skip-link:focus-visible {
	translate: 0;
}
</style>
