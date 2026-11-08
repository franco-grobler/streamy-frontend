<script setup lang="ts">
import { computed, shallowRef } from 'vue';

import { checkCountryKept, checkProfile, type ProfileField } from '@/api/credentials';
import { useApi } from '@/api/plugin';
import type { OwnProfile } from '@/api/types';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useSavingForm } from '@/composables/use-form';
import { useSavedProfile } from '@/composables/use-saved-profile';
import { ACCOUNT_FIELDS, PROFILE_FIELDS } from '@/lib/fields';
import { formatRegion } from '@/lib/format';

const { profile } = defineProps<{
	/** The profile as saved: the form starts from it. */
	profile: OwnProfile;
}>();

const COUNTRY_CODE = /^[A-Za-z]{2}$/u;

/** What each checked field needs, when the API would refuse it or (the country) not apply it. */
const NEEDED: Readonly<Record<ProfileField | 'country', string>> = {
	displayName: 'Enter a display name.',
	country: 'A country can be changed but not removed.',
};

const api = useApi();
const savedProfile = useSavedProfile();

const displayName = shallowRef(profile.displayName);
const description = shallowRef(profile.description ?? '');
const country = shallowRef(profile.country ?? '');
/** The country as saved: once there is one, it can be changed but not removed. */
const savedCountry = shallowRef(profile.country);

/** The country's name as the viewer types its code, so a mistyped code shows itself. */
const countryName = computed(() =>
	COUNTRY_CODE.test(country.value) ? formatRegion(country.value.toUpperCase()) : undefined,
);

/** The country as the API takes it, in capitals: '' for none, which is left out of the request. */
const countryCode = (): string => country.value.trim().toUpperCase();

const { pending, problem, submit, fields, saved } = useSavingForm(
	'Your profile could not be saved',
	async () => {
		const code = countryCode();
		savedProfile.value = await api.users.updateOwnProfile({
			displayName: displayName.value.trim(),
			description: description.value.trim(),
			// An omitted property is left alone.
			...(code === '' ? {} : { country: code }),
		});
		savedCountry.value = savedProfile.value.country;
	},
	{
		checker: (request, needed) => {
			checkCountryKept(request.country, savedCountry.value, needed.country);
			checkProfile(request, needed);
		},
		needed: NEEDED,
		request: () => ({ displayName: displayName.value.trim(), country: countryCode() }),
	},
);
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
