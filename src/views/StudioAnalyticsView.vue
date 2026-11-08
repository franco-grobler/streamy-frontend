<script setup lang="ts">
import { RouterLink } from 'vue-router';

import NoOwnChannel from '@/components/NoOwnChannel.vue';
import PageProblem from '@/components/PageProblem.vue';
import PeriodChoices from '@/components/PeriodChoices.vue';
import ReportOverview from '@/components/ReportOverview.vue';
import VideoPerformance from '@/components/VideoPerformance.vue';
import { useOwnChannel } from '@/composables/use-own-channel';
import { useReportPeriod } from '@/composables/use-report-period';
import { DEFAULT_PERIOD_DAYS, type PeriodDays } from '@/lib/analytics-period';
import { RouteName } from '@/router/routes';

const { days = DEFAULT_PERIOD_DAYS } = defineProps<{
	/** How far back the reports reach, from the address. */
	days?: PeriodDays;
}>();

const { state, reload } = useOwnChannel();

const period = useReportPeriod(() => days);
</script>

<template>
	<PageProblem v-if="state.status === 'error'" thing="channel" :error="state.error" @retry="reload" />
	<section v-else class="analytics" aria-labelledby="analytics-title">
		<RouterLink class="secondary" :to="{ name: RouteName.Studio }">Back to the studio</RouterLink>
		<h1 id="analytics-title">Analytics</h1>
		<template v-if="state.status === 'ready' && state.data.channel">
			<PeriodChoices :days="days" />
			<ReportOverview kind="channel" :subject-id="state.data.channel.id" :period="period" />
			<VideoPerformance :channel-id="state.data.channel.id" :period="period" />
		</template>
		<p v-else-if="state.status === 'loading'" role="status">Loading your channel…</p>
		<NoOwnChannel v-else />
	</section>
</template>

<style scoped>
.analytics {
	gap: var(--space-8);
}
</style>
