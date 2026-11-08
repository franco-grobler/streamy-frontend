<script setup lang="ts" generic="TReport">
import { useId } from 'vue';

import LoadFailure from '@/components/LoadFailure.vue';
import { useHeldAsync } from '@/composables/use-held-async';
import { useOwnerOnly } from '@/composables/use-owner-only';
import { useRefreshWhileInView } from '@/composables/use-refresh-while-in-view';
import { formatClock } from '@/lib/format';

const { title, load, reloadOn, refreshEvery } = defineProps<{
	/** The section's heading. */
	title: string;
	/** What the section reports on, as a noun phrase: "the channel's figures". */
	subject: string;
	/** Loads the report. */
	load: () => Promise<TReport>;
	/** What the report depends on, such as its period: it loads again when this reads something else. */
	reloadOn: () => unknown;
	/**
	 * For figures that change as they happen: how often, in milliseconds, they are loaded again while the page is in
	 * view, keeping the last shown meanwhile and if that fails, and saying when they were updated.
	 */
	refreshEvery?: number;
}>();

defineSlots<{
	/** The report, once it has loaded. */
	default: (scope: { report: TReport }) => unknown;
	/** Controls for what the section shows, such as its order: under the heading, before the report. */
	controls?: () => unknown;
}>();

const titleId = useId();
// Every report is its channel's owner's alone: a 403 means this browser has the wrong channel down as the viewer's.
const ownerOnly = useOwnerOnly();
const { state, held, heldAt, refreshFailed, reload, refresh } = useHeldAsync(async () => ownerOnly(load), reloadOn);
if (refreshEvery !== undefined) {
	useRefreshWhileInView(() => {
		void refresh();
	}, refreshEvery);
}
</script>

<template>
	<section class="report-section" :aria-labelledby="titleId">
		<h2 :id="titleId">{{ title }}</h2>
		<slot name="controls" />
		<LoadFailure
			v-if="state.status === 'error'"
			:what="`${subject[0]?.toUpperCase()}${subject.slice(1)}`"
			:error="state.error"
			@retry="reload"
		/>
		<p v-else-if="held === undefined" role="status">Loading {{ subject }}…</p>
		<div v-else class="report" :class="{ stale: state.status === 'loading' }" :aria-busy="state.status === 'loading'">
			<slot :report="held" />
			<p v-if="refreshEvery !== undefined && heldAt" class="secondary updated">
				Updated {{ formatClock(heldAt.toISOString())
				}}<template v-if="refreshFailed">; newer figures could not be loaded, and are tried again shortly</template>.
			</p>
		</div>
	</section>
</template>

<style scoped>
.report {
	display: grid;
	gap: var(--space-8);
	transition: opacity var(--duration-base) var(--ease-standard);
}

/* A new period loading keeps the last one in view, faded, rather than flashing empty. */
.stale {
	opacity: 0.5;
}
</style>
