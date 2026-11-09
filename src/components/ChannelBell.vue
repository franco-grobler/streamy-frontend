<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';

import { useApi } from '@/api/plugin';
import type { ChannelSummary } from '@/api/types';
import ChannelName from '@/components/ChannelName.vue';
import { useBellLevel } from '@/composables/use-bell-level';
import { useListedChannel } from '@/composables/use-channel';
import { failureMessage, useSubmission } from '@/composables/use-form';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { BELL_LEVELS, type BellLevel, type ChannelLevel, followDefaultLabel } from '@/lib/notifications';

const { channelId, channel, defaultLevel } = defineProps<{
	channelId: string;
	/** The channel as the subscription described it: without it, the row looks it up. */
	channel?: DeepReadonly<ChannelSummary> | undefined;
	/** The viewer's default level, as the settings page has it, for "Your default" to name; unknown until it loads. */
	defaultLevel?: BellLevel | undefined;
}>();

const api = useApi();
const { state } = useListedChannel(
	() => channelId,
	() => channel,
);
const named = computed(() => (state.value.status === 'ready' ? state.value.data : undefined));
const title = computed(() => named.value?.title ?? 'A channel you subscribe to');

/** What the viewer chose here; "default" hands the channel back to their default level. */
const choice = shallowRef<ChannelLevel | ''>('');
const { state: ownLevel } = useBellLevel(() => channelId);
// The choice starts at the channel's level once that arrives, unless the viewer chose one before it did.
watch(ownLevel, (read) => {
	if (read.status === 'ready' && choice.value === '') {
		choice.value = read.data;
	}
});
/** The choice the last answer was about: "Saved." or the problem says nothing of any other. */
const answered = shallowRef<ChannelLevel>();
const saved = shallowRef(false);
const current = computed(() => answered.value !== undefined && answered.value === choice.value);

// Saved with the button, never on change: arrowing through a closed select changes it once per option passed.
const { pending, problem, submit } = useSubmission(
	async () => {
		const chosen = choice.value;
		if (chosen === '') {
			return;
		}
		saved.value = false;
		answered.value = undefined;
		try {
			await (chosen === 'default'
				? api.notifications.resetNotificationLevel(channelId)
				: api.notifications.setNotificationLevel(channelId, { level: chosen }));
			saved.value = true;
		} finally {
			answered.value = chosen;
		}
	},
	(failure) => failureMessage('That could not be saved', failure),
);
</script>

<template>
	<div class="channel-bell gutter-row">
		<img v-if="named?.avatarUrl" class="avatar" :src="named.avatarUrl" alt="" loading="lazy" />
		<form class="cluster settings" @submit.prevent="submit">
			<p :id="`bell-${channelId}`" class="name"><ChannelName :channel-id="channelId" :title="title" /></p>
			<select v-model="choice" class="field" :aria-label="`Notifications from ${title}`">
				<option value="" disabled>Choose…</option>
				<option value="default">{{ followDefaultLabel(defaultLevel) }}</option>
				<option v-for="level in BELL_LEVELS" :key="level.value" :value="level.value">{{ level.label }}</option>
			</select>
			<!-- One Save per channel: each is described by its channel's name. -->
			<button type="submit" :aria-disabled="pending" :aria-describedby="`bell-${channelId}`">
				{{ pending ? 'Saving…' : 'Save' }}
			</button>
			<p v-if="current && saved" class="secondary" role="status">Saved.</p>
			<p v-else-if="current && problem" role="alert">{{ problem }}</p>
			<p v-else-if="choice === '' && ownLevel.status === 'error'" class="secondary">Its level couldn't be loaded.</p>
		</form>
	</div>
</template>

<style scoped>
.settings {
	grid-column: 2;
	justify-content: space-between;
}

.name {
	font-weight: var(--weight-semibold);
}
</style>
