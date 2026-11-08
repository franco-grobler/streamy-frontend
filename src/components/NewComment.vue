<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router';

import { useApi } from '@/api/plugin';
import type { Comment } from '@/api/types';
import CommentForm from '@/components/CommentForm.vue';
import { signInLocation } from '@/router/locations';
import { useSession } from '@/session/plugin';

const { videoId } = defineProps<{ videoId: string }>();

const emit = defineEmits<{ posted: [comment: Comment] }>();

const api = useApi();
const session = useSession();
const route = useRoute();

const post = async (text: string): Promise<Comment> => api.comments.createComment(videoId, { text });
</script>

<template>
	<!-- A signed-out viewer is offered sign-in, coming back here after. -->
	<CommentForm
		v-if="session.signedIn.value"
		label="Add a comment"
		submit-label="Comment"
		:post="post"
		@posted="(comment) => emit('posted', comment)"
	/>
	<p v-else class="secondary"><RouterLink :to="signInLocation(route.fullPath)">Sign in</RouterLink> to comment.</p>
</template>
