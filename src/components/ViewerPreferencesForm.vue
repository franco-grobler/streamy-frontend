<script setup lang="ts">
import { computed, shallowRef } from 'vue';

import { useApi } from '@/api/plugin';
import type { ViewerPreferences } from '@/api/types';
import HintedCheck from '@/components/HintedCheck.vue';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useSavingForm } from '@/composables/use-form';
import { PREFERENCE_FIELDS } from '@/lib/fields';
import { formatLanguage, formatRegion } from '@/lib/format';

const { preferences } = defineProps<{
	/** The preferences as saved: the form starts from them. */
	preferences: ViewerPreferences;
}>();

type Quality = NonNullable<ViewerPreferences['defaultQuality']>;

const QUALITIES: readonly Quality[] = ['auto', '144p', '240p', '360p', '480p', '720p', '1080p', '1440p', '2160p'];
/** The speeds the API allows, from a quarter to double, a quarter apart. */
const SLOWEST_RATE = 0.25;
const FASTEST_RATE = 2;
const RATE_STEP = 0.25;
const RATES: readonly number[] = Array.from(
	{ length: (FASTEST_RATE - SLOWEST_RATE) / RATE_STEP + 1 },
	(_unused, index) => SLOWEST_RATE + index * RATE_STEP,
);
const NORMAL_RATE = 1;
const REGION_CODE = /^[A-Za-z]{2}$/u;

const api = useApi();

const language = shallowRef(preferences.language);
const region = shallowRef(preferences.region);
const restrictedMode = shallowRef(preferences.restrictedMode);
const autoplay = shallowRef(preferences.autoplay);
const defaultQuality = shallowRef<Quality>(preferences.defaultQuality ?? 'auto');
const savedRate = preferences.defaultPlaybackRate ?? NORMAL_RATE;
/** The speeds offered: the API's quarter steps, and a saved speed between them (set elsewhere) as well. */
const rates = RATES.includes(savedRate) ? RATES : [...RATES, savedRate].toSorted((slower, faster) => slower - faster);
const defaultPlaybackRate = shallowRef(savedRate);

/** What the codes stand for, as the viewer types them, so a mistyped code shows itself. */
const languageName = computed(() => formatLanguage(language.value.trim()));
const regionName = computed(() =>
	REGION_CODE.test(region.value) ? formatRegion(region.value.toUpperCase()) : undefined,
);

/*
 * Preferences are replaced whole: every one is sent, changed or not, starting from the saved ones, so a preference this
 * form doesn't show (one the API adds, or another client sets) is kept as it is.
 */
const { pending, problem, submit, fields, saved } = useSavingForm('Your preferences could not be saved', async () => {
	await api.users.replacePreferences({
		...preferences,
		language: language.value.trim(),
		region: region.value.trim().toUpperCase(),
		restrictedMode: restrictedMode.value,
		autoplay: autoplay.value,
		defaultQuality: defaultQuality.value,
		defaultPlaybackRate: defaultPlaybackRate.value,
	});
});
</script>

<template>
	<SubmitForm label="Save preferences" busy-label="Saving…" :pending="pending" :problem="problem" @submit="submit">
		<!-- TODO(franco-grobler/streamy-frontend#66): the player doesn't use these yet. -->
		<p class="secondary">
			Restricted mode applies as soon as it is saved. The rest are saved with your account, but nothing uses them yet:
			for now they don't change what you see or how videos play.
		</p>
		<TextField
			v-model="language"
			label="Language"
			:hint="`${languageName}: a language tag, such as en, en-GB or pt-BR.`"
			:input="PREFERENCE_FIELDS.language"
			:errors="fields['language']"
		/>
		<TextField
			v-model="region"
			label="Region"
			:hint="regionName ?? 'Two letters, such as GB or ZA: what is trending where.'"
			:input="PREFERENCE_FIELDS.region"
			:errors="fields['region']"
		/>
		<HintedCheck
			v-model="restrictedMode"
			name="restrictedMode"
			label="Restricted mode"
			hint="Hides videos their creators marked age-restricted: from search, your feeds, related videos, channels and other people's playlists, and from new-upload notifications. In your own playlists they show as unavailable, and none of them opens. Your own videos are never hidden from you."
		/>
		<label class="check"
			><input v-model="autoplay" type="checkbox" name="autoplay" /> Play the next video by itself</label
		>
		<label class="setting cluster">
			Start videos at
			<select v-model="defaultQuality" class="field" name="defaultQuality">
				<option v-for="quality in QUALITIES" :key="quality" :value="quality">
					{{ quality === 'auto' ? 'the best quality for the connection' : quality }}
				</option>
			</select>
		</label>
		<label class="setting cluster">
			Play at
			<select v-model.number="defaultPlaybackRate" class="field" name="defaultPlaybackRate">
				<option v-for="rate in rates" :key="rate" :value="rate">
					{{ rate === NORMAL_RATE ? 'normal speed' : `${rate}x` }}
				</option>
			</select>
		</label>
		<p v-if="saved" role="status">Saved.</p>
	</SubmitForm>
</template>

<style scoped>
/* A setting's words around its select, which drops below them on a narrow screen. */
.setting {
	gap: var(--space-2);
}
</style>
