<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { useApi } from '@/api/plugin';
import type { Comment } from '@/api/types';
import CommentForm from '@/components/CommentForm.vue';
import CommentThread from '@/components/CommentThread.vue';
import PagedList from '@/components/PagedList.vue';
import { useApiPages } from '@/composables/use-api-pages';
import { signInLocation } from '@/router/locations';
import { useSession } from '@/session/plugin';

const { videoId } = defineProps<{ videoId: string }>();

const api = useApi();
const session = useSession();
const route = useRoute();
const pages = useApiPages(
	() => videoId,
	async (client, id, query) => client.comments.listComments(id, query),
);
const now = new Date();

/** What the viewer posted on this video since it opened, newest first, above what was loaded. */
const posted = shallowRef<readonly Comment[]>([]);
watch(
	() => videoId,
	() => {
		posted.value = [];
	},
);

const postComment = async (text: string): Promise<Comment> => api.comments.createComment(videoId, { text });
</script>

<template>
	<section class="video-comments" aria-labelledby="comments-title">
		<h2 id="comments-title">Comments</h2>
		<CommentForm
			v-if="session.signedIn.value"
			label="Add a comment"
			submit-label="Comment"
			:post="postComment"
			@posted="(comment) => (posted = [comment, ...posted])"
		/>
		<p v-else class="secondary"><RouterLink :to="signInLocation(route.fullPath)">Sign in</RouterLink> to comment.</p>
		<PagedList :pages="pages" noun="comments" :added="posted" added-first>
			<template #item="{ item }">
				<CommentThread :comment="item" :now="now" />
			</template>
		</PagedList>
	</section>
</template>
