<script setup lang="ts">
import { computed } from 'vue';

import QueryChoices from '@/components/QueryChoices.vue';
import { DEFAULT_PERIOD_DAYS, PERIOD_DAYS, type PeriodDays } from '@/lib/analytics-period';

const { days } = defineProps<{
	/** The period the reports show. */
	days: PeriodDays;
}>();

/** Each period a link to this page for it; the default needs no `days` in the address. */
const choices = computed(() =>
	PERIOD_DAYS.map((option) => ({
		key: String(option),
		label: `Last ${String(option)} days`,
		to: { query: option === DEFAULT_PERIOD_DAYS ? {} : { days: String(option) } },
		current: option === days,
	})),
);
</script>

<template>
	<QueryChoices label="Period" :choices="choices" />
</template>
