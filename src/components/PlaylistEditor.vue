<script setup lang="ts">
import { shallowRef } from 'vue';

import { checkPlaylist } from '@/api/credentials';
import { useApi } from '@/api/plugin';
import type { Playlist } from '@/api/types';
import PlaylistFields from '@/components/PlaylistFields.vue';
import SubmitForm from '@/components/SubmitForm.vue';
import TextField from '@/components/TextField.vue';
import { useFieldErrors, useSubmission } from '@/composables/use-form';
import type { DeepReadonly } from '@/lib/deep-readonly';
import { PLAYLIST_FIELDS, PLAYLIST_NEEDS } from '@/lib/fields';

const { playlist } = defineProps<{
	/** The playlist to change; without one, a new playlist is made. */
	playlist?: DeepReadonly<Playlist> | undefined;
}>();

/** Saved: the playlist as the API answered, made or changed. */
const emit = defineEmits<{ saved: [playlist: DeepReadonly<Playlist>] }>();

const api = useApi();
const title = shallowRef(playlist?.title ?? '');
const description = shallowRef(playlist?.description ?? '');
// A new playlist is private until the viewer says otherwise.
const visibility = shallowRef<Playlist['visibility']>(playlist?.visibility ?? 'private');

const { fields, describe, clear } = useFieldErrors(
	`The playlist could not be ${playlist === undefined ? 'created' : 'saved'}`,
);
const { pending, problem, submit } = useSubmission(async () => {
	clear();
	const changes = { title: title.value.trim(), description: description.value.trim(), visibility: visibility.value };
	// A title of spaces is blank once trimmed: said under the field, before anything is sent.
	checkPlaylist({ title: changes.title, visibility: changes.visibility }, PLAYLIST_NEEDS);
	const saved = await (playlist === undefined
		? api.playlists.createPlaylist(changes)
		: api.playlists.updatePlaylist(playlist.id, changes));
	emit('saved', saved);
}, describe);
</script>

<template>
	<SubmitForm
		:label="playlist === undefined ? 'Create playlist' : 'Save changes'"
		:busy-label="playlist === undefined ? 'Creating…' : 'Saving…'"
		:pending="pending"
		:problem="problem"
		@submit="submit"
	>
		<PlaylistFields v-model:title="title" v-model:visibility="visibility" :errors="fields" />
		<TextField
			v-model="description"
			label="Description"
			:input="PLAYLIST_FIELDS.description"
			:errors="fields['description']"
		/>
	</SubmitForm>
</template>
