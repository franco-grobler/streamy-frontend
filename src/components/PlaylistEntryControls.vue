<script setup lang="ts">
const {
	itemId,
	position,
	first,
	last,
	busy = false,
	unlike = false,
} = defineProps<{
	itemId: string;
	/** Where the item is in the playlist, from 1, which names what each control acts on. */
	position: number;
	/** At the top, it cannot move up; at the bottom of all that is loaded, down. */
	first: boolean;
	last: boolean;
	/** A change is on its way to the API: every control does nothing until it is through, and says so. */
	busy?: boolean;
	/** On Liked videos: they keep the order they were liked in, and leave by being unliked, so Unlike is the one control. */
	unlike?: boolean;
}>();

const emit = defineEmits<{ move: [by: -1 | 1]; remove: [] }>();
</script>

<template>
	<!--
		Each control keeps its place and stays focusable at the ends (aria-disabled), so keyboard focus is never dropped as an
		item reaches the top or bottom. Their ids let focus follow an item as it moves.
	-->
	<div class="entry-controls cluster">
		<button
			v-if="!unlike"
			:id="`up-${itemId}`"
			type="button"
			class="quiet"
			:aria-disabled="first || busy"
			:aria-label="`Move video ${position} up`"
			@click="emit('move', -1)"
		>
			Up
		</button>
		<button
			v-if="!unlike"
			:id="`down-${itemId}`"
			type="button"
			class="quiet"
			:aria-disabled="last || busy"
			:aria-label="`Move video ${position} down`"
			@click="emit('move', 1)"
		>
			Down
		</button>
		<button
			:id="`remove-${itemId}`"
			type="button"
			class="quiet"
			:aria-disabled="busy"
			:aria-label="`${unlike ? 'Unlike' : 'Remove'} video ${position}`"
			@click="emit('remove')"
		>
			{{ unlike ? 'Unlike' : 'Remove' }}
		</button>
	</div>
</template>

<style scoped>
.entry-controls {
	gap: var(--space-3);
}

/* At an end, the control stays where it is but reads as one that does nothing. */
.quiet[aria-disabled='true'] {
	color: var(--color-text-muted);
	text-decoration: none;
	cursor: default;
}
</style>
