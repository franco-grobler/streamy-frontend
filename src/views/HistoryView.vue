<script setup lang="ts">
import { shallowRef, useTemplateRef } from 'vue';

import { useApi } from '@/api/plugin';
import HistoryEntry from '@/components/HistoryEntry.vue';
import PagedList from '@/components/PagedList.vue';
import { failureMessage, useSubmission } from '@/composables/use-form';
import { mapPage, usePages } from '@/composables/use-pages';
import { useSession } from '@/session/plugin';

const api = useApi();
const session = useSession();
/** Moves on once the history is cleared, so the list starts again, empty. */
const cleared = shallowRef(0);
const pages = usePages(
	async (query) => {
		await session.ready;
		// An entry names its video and no more: it is keyed by the video, which the history holds once.
		return mapPage(await api.engagement.listHistory(query), (entries) =>
			entries.map((entry) => ({ id: entry.videoId, ...entry })),
		);
	},
	() => cleared.value,
);
const now = new Date();
const heading = useTemplateRef<HTMLHeadingElement>('heading');
const toggle = useTemplateRef<HTMLButtonElement>('toggle');
const disclosure = useTemplateRef<HTMLDetailsElement>('disclosure');

/*
 * Whether recording is paused, as the API last said, and not known before then: the API can change it but not say it,
 * so until the viewer pauses or resumes, the page offers both rather than guess.
 * TODO(franco-grobler/streamy-backend#16): read it as the page opens.
 */
const paused = shallowRef<boolean>();
/** What the viewer last asked for: to pause, or to resume. */
const pausing = shallowRef(true);
const changeFailure = (error: unknown): string =>
	failureMessage(`Watch history could not be ${pausing.value ? 'paused' : 'resumed'}`, error);
const {
	pending: changing,
	problem: changeProblem,
	submit: change,
} = useSubmission(async () => {
	({ paused: paused.value } = await api.engagement.setHistoryPaused({ paused: pausing.value }));
}, changeFailure);

const setPaused = async (pause: boolean): Promise<void> => {
	// Checked here as well, so a second press can't change what the first is reported as.
	if (!changing.value) {
		pausing.value = pause;
		await change();
	}
};

/** Resumes while the state isn't known; this button goes once it is, so focus moves to the one left. */
const resume = async (): Promise<void> => {
	await setPaused(false);
	if (paused.value === false) {
		toggle.value?.focus();
	}
};

/** Whether the history was cleared by the last press, to say so. */
const clearDone = shallowRef(false);
const clearFailure = (error: unknown): string => failureMessage('Watch history could not be cleared', error);
const {
	pending: clearing,
	problem: clearProblem,
	submit: clear,
} = useSubmission(async () => {
	clearDone.value = false;
	await api.engagement.clearHistory();
	cleared.value += 1;
	clearDone.value = true;
	// Closing the disclosure hides the button pressed, so focus moves to the page's heading.
	disclosure.value?.removeAttribute('open');
	heading.value?.focus();
}, clearFailure);
</script>

<template>
	<section class="history" aria-labelledby="history-title">
		<h1 id="history-title" ref="heading" tabindex="-1">History</h1>
		<div class="controls cluster">
			<!-- The same element whatever it offers, so keyboard focus stays on it as the state changes. -->
			<button ref="toggle" type="button" class="quiet" :aria-disabled="changing" @click="setPaused(paused !== true)">
				{{ paused === true ? 'Resume watch history' : 'Pause watch history' }}
			</button>
			<button v-if="paused === undefined" type="button" class="quiet" :aria-disabled="changing" @click="resume">
				Resume watch history
			</button>
			<!-- A disclosure, so clearing everything takes a second, deliberate press. -->
			<details ref="disclosure" class="clear">
				<summary class="quiet">Clear watch history</summary>
				<p>This removes every video from your watch history, and can't be undone.</p>
				<button type="button" :aria-disabled="clearing" @click="clear">Clear history</button>
			</details>
		</div>
		<p v-if="paused === true" role="status">Watch history is paused: what you watch now isn't added.</p>
		<p v-else-if="paused === false" role="status">Watch history is on: what you watch is added.</p>
		<p v-if="clearDone" role="status">Watch history cleared.</p>
		<p v-if="changeProblem" role="alert">{{ changeProblem }}</p>
		<p v-if="clearProblem" role="alert">{{ clearProblem }}</p>
		<PagedList :pages="pages" noun="videos">
			<template #item="{ item }">
				<HistoryEntry :video-id="item.videoId" :watched-at="item.watchedAt" :now="now" />
			</template>
			<template #empty>Videos you watch appear here.</template>
		</PagedList>
	</section>
</template>

<style scoped>
.controls {
	gap: var(--space-4);
	align-items: start;
}

.clear summary {
	cursor: pointer;
}

.clear[open] {
	display: grid;
	gap: var(--space-2);
	justify-items: start;
}
</style>
