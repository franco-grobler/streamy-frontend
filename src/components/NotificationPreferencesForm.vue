<script setup lang="ts">
import { reactive, shallowRef, watch } from 'vue';

import { useApi } from '@/api/plugin';
import type { InboxEntry, NotificationPreferences } from '@/api/types';
import SubmitForm from '@/components/SubmitForm.vue';
import { useFieldErrors, useSubmission } from '@/composables/use-form';

const { preferences } = defineProps<{
	/** The preferences as saved: the form starts from them. */
	preferences: NotificationPreferences;
}>();

// The kinds the spec lists: an inbox entry of a kind it doesn't list yet (`other`) has no setting.
type Kind = Exclude<InboxEntry['kind'], 'other'>;
type Level = NotificationPreferences['defaultLevel'];

/** The default levels, as the viewer reads them. */
const LEVELS: readonly { readonly value: Level; readonly label: string; readonly hint: string }[] = [
	{ value: 'all', label: 'Every new video', hint: 'Each time a channel you subscribe to publishes.' },
	{ value: 'personalised', label: 'Highlights', hint: 'Only the videos you are most likely to watch.' },
	{ value: 'none', label: 'None', hint: 'Nothing from channels, unless you choose otherwise for one.' },
];

/** What each kind of notification tells the viewer about, as a setting reads it. */
const KINDS: readonly { readonly value: Kind; readonly label: string }[] = [
	{ value: 'video-published', label: 'New videos from channels you subscribe to' },
	{ value: 'comment-reply', label: 'Replies to your comments' },
	{ value: 'comment-on-video', label: 'Comments on your videos' },
	{ value: 'comment-flagged', label: 'Comments on your videos flagged for review' },
	{ value: 'transcode-failed', label: 'Uploads that could not be processed' },
	{ value: 'new-subscriber', label: 'New subscribers' },
];

/** The viewer's own time zone, for quiet hours never set before. */
const LOCAL_TIME_ZONE = new Intl.DateTimeFormat().resolvedOptions().timeZone;

const api = useApi();

const defaultLevel = shallowRef<Level>(preferences.defaultLevel);
// A kind absent from the saved map is delivered.
const kinds = reactive(Object.fromEntries(KINDS.map(({ value }) => [value, preferences.kinds?.[value] ?? true])));
const push = shallowRef(preferences.push ?? true);
const email = shallowRef(preferences.email ?? false);
const quietStart = shallowRef(preferences.quietHoursStart ?? '');
const quietEnd = shallowRef(preferences.quietHoursEnd ?? '');
const timeZone = preferences.timeZone ?? LOCAL_TIME_ZONE;
const saved = shallowRef(false);

// "Saved." is about what was saved: any change after it is not.
watch([defaultLevel, kinds, push, email, quietStart, quietEnd], () => {
	saved.value = false;
});

const { fields, against, describe, clear } = useFieldErrors('Your settings could not be saved');

/**
 * Quiet hours are both times or neither: half of them says nothing. Cleared, they keep the saved time zone: the API
 * replaces the settings whole, and one left out is reset.
 */
const quietHours = (): { quietHoursStart?: string; quietHoursEnd?: string; timeZone?: string } | undefined => {
	if (quietStart.value === '' && quietEnd.value === '') {
		return preferences.timeZone === undefined ? {} : { timeZone: preferences.timeZone };
	}
	return quietStart.value === '' || quietEnd.value === ''
		? undefined
		: { quietHoursStart: quietStart.value, quietHoursEnd: quietEnd.value, timeZone };
};

const { pending, problem, submit } = useSubmission(async () => {
	clear();
	saved.value = false;
	const quiet = quietHours();
	if (quiet === undefined) {
		against('quietHours', 'Set both times, or neither.');
		return;
	}
	await api.notifications.replaceNotificationPreferences({
		defaultLevel: defaultLevel.value,
		// From the saved map: a kind this form doesn't list, turned off elsewhere, stays off (absent means delivered).
		kinds: { ...preferences.kinds, ...kinds },
		push: push.value,
		email: email.value,
		...quiet,
	});
	saved.value = true;
}, describe);
</script>

<template>
	<SubmitForm label="Save" busy-label="Saving…" :pending="pending" :problem="problem" @submit="submit">
		<fieldset class="options">
			<legend>From channels you subscribe to</legend>
			<label v-for="level in LEVELS" :key="level.value" class="check">
				<input v-model="defaultLevel" type="radio" name="defaultLevel" :value="level.value" />
				<span class="card-text">
					<span>{{ level.label }}</span>
					<span class="secondary">{{ level.hint }}</span>
				</span>
			</label>
		</fieldset>
		<fieldset class="options">
			<legend>What to tell you about</legend>
			<label v-for="kind in KINDS" :key="kind.value" class="check">
				<input v-model="kinds[kind.value]" type="checkbox" :name="kind.value" />
				<span>{{ kind.label }}</span>
			</label>
		</fieldset>
		<fieldset class="options">
			<legend>Where to tell you</legend>
			<label class="check"><input v-model="push" type="checkbox" name="push" /> <span>On your devices</span></label>
			<label class="check"><input v-model="email" type="checkbox" name="email" /> <span>By email</span></label>
		</fieldset>
		<fieldset class="options" aria-describedby="quiet-hours-hint">
			<legend>Quiet hours</legend>
			<p id="quiet-hours-hint" class="secondary">
				Nothing pushed to your devices between these times, in {{ timeZone }}.
			</p>
			<div class="cluster">
				<label class="time">From <input v-model="quietStart" class="field" type="time" name="quietHoursStart" /></label>
				<label class="time">Until <input v-model="quietEnd" class="field" type="time" name="quietHoursEnd" /></label>
			</div>
			<p v-if="fields['quietHours']" class="field-error">{{ fields['quietHours']?.join(' ') }}</p>
		</fieldset>
		<p v-if="saved" role="status">Saved.</p>
	</SubmitForm>
</template>

<style scoped>
.time {
	display: inline-flex;
	align-items: center;
	gap: var(--space-2);
}
</style>
