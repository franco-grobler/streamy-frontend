<script setup lang="ts">
import { shallowRef, useTemplateRef, watch } from 'vue';

import { useApi } from '@/api/plugin';
import HistoryEntry from '@/components/HistoryEntry.vue';
import PagedList from '@/components/PagedList.vue';
import { useAsync } from '@/composables/use-async';
import { failureMessage, useSubmission } from '@/composables/use-form';
import { useOwnPages } from '@/composables/use-own-pages';
import { mapPage } from '@/composables/use-pages';

const api = useApi();
/** Moves on once the history is cleared, so the list starts again, empty. */
const cleared = shallowRef(0);
// An entry names its video and no more: it is keyed by the video, which the history holds once.
const pages = useOwnPages(
	async (own, query) =>
		mapPage(await own.engagement.listHistory(query), (entries) =>
			entries.map((entry) => ({ id: entry.videoId, ...entry })),
		),
	() => cleared.value,
);
const now = new Date();
const heading = useTemplateRef<HTMLHeadingElement>('heading');
const toggle = useTemplateRef<HTMLButtonElement>('toggle');
const disclosure = useTemplateRef<HTMLDetailsElement>('disclosure');

/*
 * Whether recording is paused, as the API last said: read as the page opens, then as each change answers. Undefined
 * while it is read, when the page says it is checking; `unknown` if it could not be, and then, until the viewer pauses
 * or resumes, the page offers both rather than guess.
 */
const paused = shallowRef<boolean | 'unknown'>();
// Until the read lands there is nothing to press, so it never overwrites a change.
const { state: read } = useAsync(async () => api.engagement.getHistoryPaused());
watch(read, (state) => {
	paused.value = state.status === 'ready' ? state.data.paused : 'unknown';
});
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
			<template v-if="paused !== undefined">
				<button ref="toggle" type="button" class="quiet" :aria-disabled="changing" @click="setPaused(paused !== true)">
					{{ paused === true ? 'Resume watch history' : 'Pause watch history' }}
				</button>
				<button v-if="paused === 'unknown'" type="button" class="quiet" :aria-disabled="changing" @click="resume">
					Resume watch history
				</button>
			</template>
			<!-- A disclosure, so clearing everything takes a second, deliberate press. -->
			<details ref="disclosure" class="clear">
				<summary class="quiet">Clear watch history</summary>
				<p>This removes every video from your watch history, and can't be undone.</p>
				<button type="button" :aria-disabled="clearing" @click="clear">Clear history</button>
			</details>
		</div>
		<p v-if="paused === true" role="status">Watch history is paused: what you watch now isn't added.</p>
		<p v-else-if="paused === false" role="status">Watch history is on: what you watch is added.</p>
		<p v-else-if="paused === 'unknown'" class="secondary" role="status">Can't tell whether watch history is paused.</p>
		<p v-else class="secondary" role="status">Checking whether watch history is paused…</p>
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
