<script setup lang="ts">
import { shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { type ChannelField, checkChannel } from '@/api/credentials';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { nextPageFailed, useFieldErrors, useSubmission } from '@/composables/use-form';
import { useCreateOwnChannel } from '@/composables/use-own-channel';
import { asHandle, channelRefusal, type HandleRefusal } from '@/lib/channel-handle';
import { CHANNEL_FIELDS } from '@/lib/fields';
import { RouteName } from '@/router/routes';

const { next } = defineProps<{
	/** Where to go once the channel is made, a path within the app; the new channel's page when there is none. */
	next?: string | undefined;
}>();

/** Why a handle cannot be had, in the viewer's words. */
const REFUSALS: Readonly<Record<HandleRefusal, string>> = {
	taken: 'That handle is taken. Try another.',
	reserved: 'That handle is reserved. Try another.',
	'recently-released': 'That handle was given up recently, and cannot be claimed again yet. Try another.',
	invalid: 'A handle is 3 to 30 letters, digits, dots, dashes or underscores.',
	other: "That handle can't be used. Try another.",
};

/** What each field the API would refuse outright needs: in practice a name of nothing but spaces. */
const NEEDED: Readonly<Record<ChannelField, string>> = { handle: REFUSALS.invalid, title: 'Enter a channel name.' };

const createOwnChannel = useCreateOwnChannel();
const router = useRouter();

const handle = shallowRef('');
const title = shallowRef('');
const { fields, against, describe, clear } = useFieldErrors('Your channel could not be created');
/** The channel, once made: from then on, what fails is the next page, not the channel. */
const made = shallowRef<{ readonly handle: string }>();

/** What went wrong, said where it applies: against the handle, the fields at fault, or above the form. */
const report = (error: unknown): string | undefined => {
	if (made.value !== undefined) {
		return nextPageFailed('Your channel is made');
	}
	const refusal = channelRefusal(error);
	if (refusal === undefined) {
		return describe(error);
	}
	if (refusal === 'second-channel') {
		return 'You already have a channel.';
	}
	against('handle', REFUSALS[refusal]);
	return undefined;
};

const { pending, problem, submit } = useSubmission(async () => {
	clear();
	const channel = { handle: asHandle(handle.value), title: title.value.trim() };
	checkChannel(channel, NEEDED);
	made.value = await createOwnChannel(channel);
	await router.replace(next ?? { name: RouteName.Channel, params: { handle: made.value.handle } });
}, report);
</script>

<template>
	<section class="create-channel" aria-labelledby="create-channel-title">
		<h1 id="create-channel-title">Create your channel</h1>
		<p>A channel is how you appear when you comment, and where your videos live.</p>
		<SubmitForm
			label="Create channel"
			busy-label="Creating your channel…"
			:pending="pending"
			:problem="problem"
			@submit="submit"
		>
			<TextField
				v-model="title"
				label="Channel name"
				hint="Shown on your channel and your videos."
				:input="CHANNEL_FIELDS.title"
				:errors="fields['title']"
			/>
			<TextField
				v-model="handle"
				label="Handle"
				hint="Your channel's address, such as @coldwaterclub: 3 to 30 letters, digits, dots, dashes or underscores."
				:input="CHANNEL_FIELDS.handle"
				:errors="fields['handle']"
			/>
		</SubmitForm>
	</section>
</template>

<style scoped>
.create-channel {
	max-inline-size: var(--form-max-inline);
}
</style>
