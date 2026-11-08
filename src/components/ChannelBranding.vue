<script setup lang="ts">
import { shallowRef, useId, useTemplateRef } from 'vue';

import { useApi } from '@/api/plugin';
import SubmitForm from '@/components/SubmitForm.vue';
import { failureMessage, useSubmission } from '@/composables/use-form';
import type { ChannelEditorEmits, ChannelEditorProps } from '@/composables/use-own-channel';
import { useOwnerOnly } from '@/composables/use-owner-only';
import { uploadObject } from '@/lib/put-object';

const { channel } = defineProps<ChannelEditorProps>();

const emit = defineEmits<ChannelEditorEmits>();

type Kind = 'avatar' | 'banner';

/** The image types the API takes, and its limit on each kind of image: 6 MiB for an avatar, 10 MiB for a banner. */
const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MAX_BYTES: Readonly<Record<Kind, number>> = { avatar: 6_291_456, banner: 10_485_760 };

/** An image that cannot be an avatar or a banner. */
class NotBrandingError extends Error {
	public constructor() {
		super('An avatar is a JPEG, PNG or WebP image of at most 6 MB; a banner, of at most 10 MB.');
		this.name = 'NotBrandingError';
	}
}

const api = useApi();
const ownerOnly = useOwnerOnly();
const avatarId = useId();
const bannerId = useId();
const inputs = {
	avatar: useTemplateRef<HTMLInputElement>('avatar'),
	banner: useTemplateRef<HTMLInputElement>('banner'),
};
/** Renders the file fields anew once their images are saved, so the form no longer holds them. */
const fieldKey = shallowRef(0);

const isImageType = (type: string): type is (typeof TYPES)[number] => TYPES.some((taken) => taken === type);

/** Sends the image chosen as `kind` to storage, and gives the key it went to. */
const send = async (kind: Kind, file: Readonly<File>): Promise<string> => {
	const contentType = file.type;
	if (!isImageType(contentType) || file.size > MAX_BYTES[kind]) {
		throw new NotBrandingError();
	}
	return uploadObject(
		async () => api.users.createBrandingUpload(channel.id, { kind, contentType, sizeBytes: file.size }),
		file,
	);
};

/**
 * Sends both images chosen, then makes them the channel's: the API replaces the two together, so both are needed even
 * to change one.
 *
 * TODO(franco-grobler/streamy-backend#20): once each image can be replaced alone, send only the one chosen, and drop
 * the note asking for both.
 */
const saveImages = async (): Promise<void> => {
	const avatar = inputs.avatar.value?.files?.item(0);
	const banner = inputs.banner.value?.files?.item(0);
	if (!avatar || !banner) {
		return;
	}
	const saved = await ownerOnly(async () => {
		const [avatarKey, bannerKey] = await Promise.all([send('avatar', avatar), send('banner', banner)]);
		return api.users.replaceBranding(channel.id, { avatarKey, bannerKey });
	});
	fieldKey.value += 1;
	emit('saved', saved);
};

/** Why the images could not be saved, in the viewer's words. */
const reason = (error: unknown): string =>
	error instanceof NotBrandingError ? error.message : failureMessage('The images could not be saved', error);

const { pending, problem, submit } = useSubmission(saveImages, reason);
</script>

<template>
	<section class="branding" aria-labelledby="branding-title">
		<h2 id="branding-title">Avatar and banner</h2>
		<img v-if="channel.bannerUrl" class="banner well" :src="channel.bannerUrl" alt="Your channel's banner" />
		<img v-if="channel.avatarUrl" class="avatar avatar-large" :src="channel.avatarUrl" alt="Your channel's avatar" />
		<SubmitForm label="Save images" busy-label="Uploading…" :pending="pending" :problem="problem" @submit="submit">
			<p class="secondary">The avatar and banner are replaced together, so choose both, even to change one.</p>
			<div class="form-field">
				<label class="field-label" :for="avatarId">Avatar</label>
				<input
					:id="avatarId"
					:key="fieldKey"
					ref="avatar"
					class="field"
					name="avatar"
					type="file"
					accept="image/jpeg,image/png,image/webp"
					required
				/>
			</div>
			<div class="form-field">
				<label class="field-label" :for="bannerId">Banner</label>
				<input
					:id="bannerId"
					:key="fieldKey"
					ref="banner"
					class="field"
					name="banner"
					type="file"
					accept="image/jpeg,image/png,image/webp"
					required
				/>
			</div>
		</SubmitForm>
	</section>
</template>

<style scoped>
.banner {
	inline-size: 100%;
	aspect-ratio: 6 / 1;
	object-fit: cover;
}
</style>
