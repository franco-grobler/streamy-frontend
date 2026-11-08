<script setup lang="ts">
import { computed, shallowRef } from 'vue';

import { checkProfile, type ProfileField } from '@/api/credentials';
import { useApi } from '@/api/plugin';
import type { OwnProfile } from '@/api/types';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useFieldErrors, useSubmission } from '@/composables/use-form';
import { useSavedProfile } from '@/composables/use-saved-profile';
import { ACCOUNT_FIELDS, PROFILE_FIELDS } from '@/lib/fields';
import { formatRegion } from '@/lib/format';

const { profile } = defineProps<{
	/** The profile as saved: the form starts from it. */
	profile: OwnProfile;
}>();

const COUNTRY_CODE = /^[A-Za-z]{2}$/u;

/** What each field the API would refuse needs. */
const NEEDED: Readonly<Record<ProfileField, string>> = { displayName: 'Enter a display name.' };

const api = useApi();
const savedProfile = useSavedProfile();

const displayName = shallowRef(profile.displayName);
const description = shallowRef(profile.description ?? '');
const country = shallowRef(profile.country ?? '');
const saved = shallowRef(false);
/** The country as saved: once there is one, it can be changed but not removed. */
const savedCountry = shallowRef(profile.country);

/** The country's name as the viewer types its code, so a mistyped code shows itself. */
const countryName = computed(() =>
	COUNTRY_CODE.test(country.value) ? formatRegion(country.value.toUpperCase()) : undefined,
);

const { fields, against, describe, clear } = useFieldErrors('Your profile could not be saved');

/**
 * The country as the API takes it, in capitals ('' for none, left out of the request). None when a saved country would
 * be emptied, said against the field: the API can't clear one, so it would come back.
 */
const countryCode = (): string | undefined => {
	const code = country.value.trim().toUpperCase();
	if (code === '' && savedCountry.value !== undefined) {
		against('country', 'A country can be changed but not removed.');
		return undefined;
	}
	return code;
};

/** Sends the profile as typed, trimmed, once it is one the API would take. */
const send = async (code: string): Promise<OwnProfile> => {
	const body = {
		displayName: displayName.value.trim(),
		description: description.value.trim(),
		// An omitted property is left alone.
		...(code === '' ? {} : { country: code }),
	};
	checkProfile(body, NEEDED);
	return api.users.updateOwnProfile(body);
};

/** Saves the profile, unless there is something to say against a field first. */
const save = async (): Promise<void> => {
	clear();
	saved.value = false;
	const code = countryCode();
	if (code !== undefined) {
		savedProfile.value = await send(code);
		savedCountry.value = savedProfile.value.country;
		saved.value = true;
	}
};

const { pending, problem, submit } = useSubmission(save, describe);
</script>

<template>
	<SubmitForm label="Save profile" busy-label="Saving…" :pending="pending" :problem="problem" @submit="submit">
		<TextField
			v-model="displayName"
			label="Display name"
			hint="How you appear across Streamy."
			:input="ACCOUNT_FIELDS.displayName"
			:errors="fields['displayName']"
		/>
		<TextField
			v-model="description"
			label="About you"
			:input="PROFILE_FIELDS.description"
			:errors="fields['description']"
		/>
		<!-- TODO(franco-grobler/streamy-backend#15): the API can't clear a country yet, so a saved one can't be emptied. -->
		<TextField
			v-model="country"
			label="Country"
			:hint="countryName ?? 'Two letters, such as GB or ZA.'"
			:input="PROFILE_FIELDS.country"
			:errors="fields['country']"
		/>
		<p v-if="saved" role="status">Saved.</p>
	</SubmitForm>
</template>
