<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue';

import { ApiError, isAgeRestricted } from '@/api/api-error';
import { HTTP_CONFLICT, HTTP_FORBIDDEN, HTTP_NOT_FOUND } from '@/api/http-status';
import { useApi } from '@/api/plugin';
import type { Playback } from '@/api/types';
import RestrictedModeLink from '@/components/RestrictedModeLink.vue';
import { useAsync } from '@/composables/use-async';
import { attachStream, type Detach } from '@/lib/attach-stream';
import { formatLanguage } from '@/lib/format';
import { PlaybackReport } from '@/lib/playback-report';

const {
	videoId,
	poster,
	autoplay = false,
} = defineProps<{
	videoId: string;
	/** Shown until the video plays, and behind anything said about it. */
	poster?: string | undefined;
	/** Starts playing as soon as it can, as when a playlist moves on to its next video. */
	autoplay?: boolean;
}>();

const emit = defineEmits<{
	/** The video played to its end. */
	ended: [];
}>();

type Caption = NonNullable<Playback['captions']>[number];

/**
 * Something that stops the video playing, as the viewer is told it, whether trying again could help, and whether
 * restricted mode is what stops it, which the viewer can change.
 */
interface Problem {
	readonly message: string;
	readonly canRetry: boolean;
	readonly restricted?: boolean;
}

/** The answers the API refuses a playback with. */
const REFUSALS: ReadonlyMap<number, Problem> = new Map([
	[HTTP_FORBIDDEN, { message: "You don't have access to this video.", canRetry: false }],
	[HTTP_NOT_FOUND, { message: "This video isn't available.", canRetry: false }],
	[HTTP_CONFLICT, { message: 'This video is still being processed. Try again in a few minutes.', canRetry: true }],
]);
const AGE_RESTRICTED: Problem = {
	message: 'This video is age-restricted, and restricted mode hides it from you.',
	canRetry: false,
	restricted: true,
};
const UNREACHABLE: Problem = {
	message: 'The video could not be loaded. Check your connection and try again.',
	canRetry: true,
};
const UNSUPPORTED: Problem = {
	message: "This browser can't play the video. Try a recent version of Firefox, Chrome, Edge or Safari.",
	canRetry: false,
};
const INTERRUPTED: Problem = {
	message: 'The video stopped loading. Check your connection and try again.',
	canRetry: true,
};

/** A viewer who stopped this close to the end had finished: they start again from the beginning. */
const FINISHED_WITHIN_SECONDS = 30;

const startAt = ({ resumePosition, durationSeconds }: Playback): number => {
	const position = resumePosition?.positionSeconds ?? 0;
	return position < durationSeconds - FINISHED_WITHIN_SECONDS ? position : 0;
};

const captionLabel = ({ label, language, automatic }: Caption): string =>
	`${label ?? formatLanguage(language)}${automatic === true ? ' (auto-generated)' : ''}`;

const api = useApi();
// Asked for again for another video, and on "Try again": the stream's URLs are signed, and expire.
const { state, reload } = useAsync(
	async () => api.playback.getPlayback(videoId),
	() => videoId,
);
const media = useTemplateRef<HTMLVideoElement>('media');
/** A problem met while playing, rather than in asking how to play. */
const fault = shallowRef<Problem>();

const playing = computed(() => (state.value.status === 'ready' ? state.value.data : undefined));

const problem = computed((): Problem | undefined => {
	if (fault.value !== undefined) {
		return fault.value;
	}
	if (state.value.status !== 'error') {
		return undefined;
	}
	const { error } = state.value;
	if (isAgeRestricted(error)) {
		return AGE_RESTRICTED;
	}
	return (error instanceof ApiError ? REFUSALS.get(error.status) : undefined) ?? UNREACHABLE;
});

const interrupt = (): void => {
	fault.value = INTERRUPTED;
};

const attach = async (element: HTMLVideoElement, descriptor: Playback): Promise<Detach | undefined> => {
	try {
		const detach = await attachStream(element, {
			url: descriptor.hlsManifestUrl,
			startAt: startAt(descriptor),
			onFatal: interrupt,
		});
		if (detach === undefined) {
			fault.value = UNSUPPORTED;
		}
		return detach;
	} catch {
		// The download of hls.js failed.
		interrupt();
		return undefined;
	}
};

/** A stream can be told to stop while hls.js is still downloading: it stops as soon as it has started. */
const detachOnceAttached = async (attaching: Promise<Detach | undefined>): Promise<void> => {
	(await attaching)?.();
};

// The video element exists only while there is something to play; the stream, and its report, live as long as it does.
watch(
	[media, playing],
	([element, descriptor], _previous, onCleanup) => {
		if (element === null || descriptor === undefined) {
			return;
		}
		const attaching = attach(element, descriptor);
		const report = new PlaybackReport(element, api.playback, descriptor.videoId);
		onCleanup(() => {
			report.stop();
			void detachOnceAttached(attaching);
		});
	},
	{ flush: 'post' },
);

const retry = (): void => {
	fault.value = undefined;
	void reload();
};
</script>

<template>
	<div class="player">
		<video
			v-if="state.status === 'ready' && fault === undefined"
			ref="media"
			class="media"
			controls
			playsinline
			crossorigin="anonymous"
			:poster="poster"
			:autoplay="autoplay"
			@error="interrupt"
			@ended="emit('ended')"
		>
			<track
				v-for="caption in state.data.captions"
				:key="caption.url"
				kind="captions"
				:srclang="caption.language"
				:label="captionLabel(caption)"
				:src="caption.url"
			/>
		</video>
		<img v-else-if="poster" class="media" :src="poster" alt="" />
		<div v-if="problem" class="problem notice scrim" role="alert">
			<p>{{ problem.message }}</p>
			<RestrictedModeLink v-if="problem.restricted" />
			<button v-if="problem.canRetry" type="button" @click="retry">Try again</button>
		</div>
	</div>
</template>

<style scoped>
/* The stage: it keeps a video's shape, and on a short screen stops growing, the video letterboxed inside it. */
.player {
	position: relative;
	overflow: hidden;
	aspect-ratio: var(--ratio-video);
	max-block-size: var(--stage-max-block);
	border-radius: var(--radius-media);
	background-color: var(--color-stage);
}

.media {
	inline-size: 100%;
	block-size: 100%;
	object-fit: contain;
}

/* What went wrong, over the poster, and what can be done about it. */
.problem {
	position: absolute;
	inset: 0;
	align-content: center;
	justify-items: center;
	padding: var(--space-6);
	text-align: center;
}
</style>
