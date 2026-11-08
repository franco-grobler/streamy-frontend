<script setup lang="ts">
import { shallowRef } from 'vue';

import { checkPlaylist } from '@/api/credentials';
import LoadFailure from '@/components/LoadFailure.vue';
import PlaylistFields from '@/components/PlaylistFields.vue';
import SubmitForm from '@/components/SubmitForm.vue';
import { failureMessage, useFieldErrors, useSubmission } from '@/composables/use-form';
import { UnsavedError, useSaveTargets } from '@/composables/use-save-targets';
import { PLAYLIST_NEEDS } from '@/lib/fields';
import { type PlaylistVisibility, VISIBILITY_LABELS } from '@/lib/playlist-visibility';

const { videoId } = defineProps<{ videoId: string }>();

const { state, reload, targets, pending, problem, toggle, createAndSave } = useSaveTargets(() => videoId);

const title = shallowRef('');
// A new playlist is private until the viewer says otherwise.
const visibility = shallowRef<PlaylistVisibility>('private');
const { fields, describe, clear } = useFieldErrors('The playlist could not be created');

/** Why a playlist couldn't be made, or, made, why the video couldn't be saved to it; its title is kept either way. */
const report = (error: unknown): string | undefined =>
	error instanceof UnsavedError
		? failureMessage(`“${error.title}” is made, but the video could not be saved to it`, error.cause)
		: describe(error);

const creation = useSubmission(async () => {
	clear();
	const playlist = { title: title.value.trim(), visibility: visibility.value };
	checkPlaylist(playlist, PLAYLIST_NEEDS);
	await createAndSave(playlist);
	title.value = '';
}, report);

/** Why whether the video is in a playlist can't be told, in the viewer's words. */
const UNKNOWN = {
	'too-long': 'Too long to tell whether this video is in it.',
	unreadable: "Couldn't tell whether this video is in it.",
} as const;
</script>

<template>
	<p v-if="state.status === 'loading'" role="status">Loading your playlists…</p>
	<LoadFailure v-else-if="state.status === 'error'" what="Your playlists" :error="state.error" @retry="reload" />
	<template v-else>
		<!-- Each playlist is a toggle: pressed while the video is in it, and changed one at a time. -->
		<ul class="targets" role="list">
			<li v-for="target in targets" :key="target.playlist.id">
				<button
					type="button"
					class="target"
					:aria-pressed="target.itemId !== undefined"
					:aria-disabled="pending !== undefined || target.unknown !== undefined"
					:aria-describedby="target.unknown ? `unknown-${target.playlist.id}` : undefined"
					@click="toggle(target)"
				>
					<span class="tick" aria-hidden="true" />
					<span class="name">{{ target.playlist.title }}</span>
					<span class="secondary">{{ VISIBILITY_LABELS[target.playlist.visibility] }}</span>
				</button>
				<p v-if="target.unknown" :id="`unknown-${target.playlist.id}`" class="unknown secondary">
					{{ UNKNOWN[target.unknown] }}
				</p>
			</li>
		</ul>
		<p v-if="problem" class="form-problem" role="alert">{{ problem }}</p>
		<h3 class="new-title">New playlist</h3>
		<SubmitForm
			label="Create and save"
			busy-label="Creating…"
			:pending="creation.pending.value"
			:problem="creation.problem.value"
			@submit="creation.submit"
		>
			<PlaylistFields v-model:title="title" v-model:visibility="visibility" :errors="fields" />
		</SubmitForm>
	</template>
</template>

<style scoped>
.targets {
	display: grid;
	gap: var(--space-1);
}

/* A row the width of the dialog: the box, the playlist, and who can see it. */
.target {
	display: flex;
	inline-size: 100%;
	align-items: center;
	gap: var(--space-3);
	padding-block: var(--space-2);
	padding-inline: var(--space-2);
	background-color: transparent;
	color: var(--color-text);
	font-weight: var(--weight-regular);
	text-align: start;
}

.target:hover {
	background-color: var(--color-surface-sunken);
	color: var(--color-text);
}

.name {
	flex: 1;
	overflow-wrap: anywhere;
}

.tick {
	display: grid;
	flex: none;
	inline-size: var(--space-4);
	block-size: var(--space-4);
	place-items: center;
	border: var(--border-width) solid var(--color-text-muted);
	border-radius: var(--radius-control);
}

/* Pressed: the box outlined in the accent, and ticked in it. */
.target[aria-pressed='true'] .tick {
	border-color: var(--color-accent);
	color: var(--color-accent);
}

.target[aria-pressed='true'] .tick::after {
	content: '✓';
	font-size: var(--text-sm);
	font-weight: var(--weight-bold);
	line-height: var(--leading-tight);
}

.new-title {
	font-size: var(--text-lg);
}

/* Under the row, aligned with the playlist's name past the box. */
.unknown {
	padding-inline-start: calc(var(--space-2) + var(--space-4) + var(--space-3));
	font-size: var(--text-sm);
}
</style>
