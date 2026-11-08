<script setup lang="ts">
import { computed, shallowRef } from 'vue';

import { useApi } from '@/api/plugin';
import ChannelName from '@/components/ChannelName.vue';
import { useChannel } from '@/composables/use-channel';
import { failureMessage, useSubmission } from '@/composables/use-form';
import { BELL_LEVELS, type BellLevel } from '@/lib/notifications';

const { channelId } = defineProps<{ channelId: string }>();

/** What the viewer chose here; "default" hands the channel back to their default level. */
type Choice = BellLevel | 'default';

const api = useApi();
const { state } = useChannel(() => channelId);
const channel = computed(() => (state.value.status === 'ready' ? state.value.data : undefined));
const title = computed(() => channel.value?.title ?? 'A channel you subscribe to');

/*
 * TODO(franco-grobler/streamy-backend#14): the API sets a channel's level and resets it, but cannot say what it is: the
 * choice starts unmade, and says what was chosen here once it is saved.
 */
const choice = shallowRef<Choice | ''>('');
/** The choice the last answer was about: "Saved." or the problem says nothing of any other. */
const answered = shallowRef<Choice>();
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
		<img v-if="channel?.avatarUrl" class="avatar" :src="channel.avatarUrl" alt="" loading="lazy" />
		<form class="cluster settings" @submit.prevent="submit">
			<p :id="`bell-${channelId}`" class="name"><ChannelName :channel-id="channelId" :title="title" /></p>
			<select v-model="choice" class="field" :aria-label="`Notifications from ${title}`">
				<option value="" disabled>Choose…</option>
				<option value="default">Your default</option>
				<option v-for="level in BELL_LEVELS" :key="level.value" :value="level.value">{{ level.label }}</option>
			</select>
			<!-- One Save per channel: each is described by its channel's name. -->
			<button type="submit" :aria-disabled="pending" :aria-describedby="`bell-${channelId}`">
				{{ pending ? 'Saving…' : 'Save' }}
			</button>
			<p v-if="current && saved" class="secondary" role="status">Saved.</p>
			<p v-else-if="current && problem" role="alert">{{ problem }}</p>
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
