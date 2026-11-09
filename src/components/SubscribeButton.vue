<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';

import { useApi } from '@/api/plugin';
import { useAsync } from '@/composables/use-async';
import { useOptimisticChange } from '@/composables/use-optimistic-change';
import { allSubscribed, type Subscribed, useSubscribed } from '@/composables/use-subscriptions';
import { formatSubscribers } from '@/lib/format';
import { useSession } from '@/session/plugin';

const { channelId } = defineProps<{ channelId: string }>();

const api = useApi();
const { failed, change } = useOptimisticChange();
// A page that lists only subscribed channels says so, and nothing is asked; elsewhere, the button asks of its own.
const asked = allSubscribed() ? undefined : useSubscribed(() => channelId);

// Only the count is wanted, so a public subscriber list comes back as short as the API allows.
const { state: subscribers } = useAsync(
	async () => api.engagement.getSubscribers(channelId, { limit: 1 }),
	() => channelId,
);

/** What the viewer pressed last: it outranks what was read, however late that arrives. */
const pressed = shallowRef<boolean>();
// Signing in or out makes it someone else's press: what is asked for whoever is signed in now shows instead.
watch(useSession().signedIn, () => {
	pressed.value = undefined;
});
/** Whether the viewer subscribes; until that is known for sure, the button does nothing (see the template). */
const subscribed = computed<Subscribed>(() => pressed.value ?? (asked === undefined ? true : asked.value));
/** The channel's subscriber count, once it has come. */
const count = shallowRef<number>();
watch(subscribers, (state) => {
	count.value = state.status === 'ready' ? state.data.count : undefined;
});

/** Shows the change, and the count it makes, at once; saves it; and puts both back if it cannot be saved. */
const toggle = async (): Promise<void> => {
	const was = subscribed.value;
	if (typeof was !== 'boolean') {
		return;
	}
	await change(
		(): (() => void) => {
			const before = { pressed: pressed.value, count: count.value };
			pressed.value = !was;
			count.value = before.count === undefined ? undefined : before.count + (was ? -1 : 1);
			return () => {
				pressed.value = before.pressed;
				count.value = before.count;
			};
		},
		async () => {
			await (was ? api.engagement.unsubscribe(channelId) : api.engagement.subscribe(channelId));
		},
	);
};
</script>

<template>
	<div class="subscribe cluster">
		<!-- The label stays put while aria-pressed says whether it is on. -->
		<!-- Subscribed, the button steps back: the invitation is answered. -->
		<!-- Until it is known whether the viewer subscribes, pressing would act on a guess, so the button says it does nothing. -->
		<button
			type="button"
			:class="{ 'stepped-back': subscribed === true }"
			:aria-pressed="subscribed === true"
			:aria-disabled="typeof subscribed !== 'boolean'"
			@click="toggle"
		>
			Subscribe
		</button>
		<span v-if="count !== undefined" class="secondary">{{ formatSubscribers(count) }}</span>
		<p v-if="subscribed === 'unknown'" class="secondary">Can't tell here whether you subscribe to this channel.</p>
		<p v-if="failed" class="secondary" role="alert">Your subscription could not be saved. Try again.</p>
	</div>
</template>

<style scoped>
.subscribe {
	gap: var(--space-3);
}
</style>
