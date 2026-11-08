<script setup lang="ts">
import { nextTick, ref, shallowRef, useTemplateRef } from 'vue';

import { type ChannelDetails, checkChannelDetails } from '@/api/credentials';
import { useApi } from '@/api/plugin';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useSavingForm } from '@/composables/use-form';
import type { ChannelEditorEmits, ChannelEditorProps } from '@/composables/use-own-channel';
import { useOwnerOnly } from '@/composables/use-owner-only';
import { CHANNEL_FIELDS, CHANNEL_NEEDS } from '@/lib/fields';
import { formatTags, parseTags } from '@/lib/video-tags';

const { channel } = defineProps<ChannelEditorProps>();

const emit = defineEmits<ChannelEditorEmits>();

/** The API's limit on a channel's links. */
const MAX_LINKS = 10;

/** One link as it is edited, keyed so that removing one keeps the others' fields. */
interface LinkRow {
	readonly key: number;
	title: string;
	url: string;
}

const api = useApi();
const ownerOnly = useOwnerOnly();
const title = shallowRef(channel.title);
const description = shallowRef(channel.description ?? '');
const keywords = shallowRef(formatTags(channel.keywords ?? []));
const links = ref<LinkRow[]>((channel.links ?? []).map((link, key) => ({ key, title: link.title, url: link.url })));
let nextKey = links.value.length;
const linkList = useTemplateRef<HTMLFieldSetElement>('link-list');
const addButton = useTemplateRef<HTMLButtonElement>('add-link');

/**
 * The rows' keys in the order they were last sent: the API names a link at fault by its place in the request
 * (`links.2.url`), so this keeps what it said with the row it was said of as rows are removed or added.
 */
let sentKeys: readonly number[] = [];

/** The details as they are sent: trimmed, keywords split. Noting the rows' order, as sentKeys says. */
const typed = (): ChannelDetails => {
	sentKeys = links.value.map((link) => link.key);
	return {
		title: title.value.trim(),
		description: description.value.trim(),
		keywords: parseTags(keywords.value),
		links: links.value.map((link) => ({ title: link.title.trim(), url: link.url.trim() })),
	};
};

const { pending, problem, submit, fields, saved } = useSavingForm(
	"The channel's details could not be saved",
	async () => {
		const details = typed();
		emit('saved', await ownerOnly(async () => api.users.updateChannel(channel.id, details)));
	},
	{ checker: checkChannelDetails, needed: CHANNEL_NEEDS, request: typed },
);

/** What was found wrong with the `part` of the link in row `key`, the last time the details were sent. */
const linkErrors = (key: number, part: 'title' | 'url'): readonly string[] | undefined => {
	const sentAt = sentKeys.indexOf(key);
	return sentAt === -1 ? undefined : fields.value[`links.${String(sentAt)}.${part}`];
};

const addLink = (): void => {
	links.value.push({ key: nextKey, title: '', url: '' });
	nextKey += 1;
};

/**
 * Removes the link in row `key`. Its Remove button goes with it, so focus moves on to the row that takes its place, or
 * to "Add a link" when it was the last.
 */
const removeLink = async (key: number): Promise<void> => {
	const at = links.value.findIndex((link) => link.key === key);
	links.value = links.value.filter((link) => link.key !== key);
	await nextTick();
	const next = linkList.value?.querySelectorAll('.link').item(at)?.querySelector('input');
	(next ?? addButton.value)?.focus();
};
</script>

<template>
	<section class="channel-details" aria-labelledby="channel-details-title">
		<h2 id="channel-details-title">Details</h2>
		<SubmitForm label="Save details" busy-label="Saving…" :pending="pending" :problem="problem" @submit="submit">
			<TextField v-model="title" label="Name" :input="CHANNEL_FIELDS.title" :errors="fields['title']" />
			<TextField
				v-model="description"
				label="Description"
				hint="What your channel is about, shown on its page."
				:input="CHANNEL_FIELDS.description"
				:errors="fields['description']"
			/>
			<TextField
				v-model="keywords"
				label="Keywords"
				hint="Words that help people find your channel, separated by commas."
				:input="CHANNEL_FIELDS.keywords"
				:errors="fields['keywords']"
			/>
			<fieldset ref="link-list" class="links">
				<legend class="field-label">Links</legend>
				<p v-if="links.length === 0" class="secondary">No links yet.</p>
				<div v-for="(link, index) in links" :key="link.key" class="link">
					<TextField
						v-model="link.title"
						:label="`Link ${index + 1} name`"
						:input="{ ...CHANNEL_FIELDS.linkTitle, name: `link-title-${index}` }"
						:errors="linkErrors(link.key, 'title')"
					/>
					<TextField
						v-model="link.url"
						:label="`Link ${index + 1} address`"
						:input="{ ...CHANNEL_FIELDS.linkUrl, name: `link-url-${index}` }"
						:errors="linkErrors(link.key, 'url')"
					/>
					<button type="button" class="quiet" @click="removeLink(link.key)">Remove link {{ index + 1 }}</button>
				</div>
				<button v-if="links.length < MAX_LINKS" ref="add-link" type="button" class="quiet" @click="addLink">
					Add a link
				</button>
			</fieldset>
		</SubmitForm>
		<p v-if="saved" role="status">Channel details saved.</p>
	</section>
</template>

<style scoped>
.links,
.link {
	display: grid;
	gap: var(--space-4);
	justify-items: start;
}

.link {
	inline-size: 100%;
	padding-block-start: var(--space-3);
	border-block-start: var(--border-width) solid var(--color-border);
}
</style>
