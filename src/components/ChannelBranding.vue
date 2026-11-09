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

/** A choice of images the API would refuse, turned down before it is sent: `message` says why, for the viewer. */
class ImageChoiceError extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'ImageChoiceError';
	}
}

const NOT_BRANDING = 'An avatar is a JPEG, PNG or WebP image of at most 6 MB; a banner, of at most 10 MB.';
const NONE_CHOSEN = 'Choose an avatar, a banner or both.';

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
		throw new ImageChoiceError(NOT_BRANDING);
	}
	return uploadObject(
		async () => api.users.createBrandingUpload(channel.id, { kind, contentType, sizeBytes: file.size }),
		file,
	);
};

/** The image chosen as `kind`, if one is. */
const chosen = (kind: Kind): File | undefined => inputs[kind].value?.files?.item(0) ?? undefined;

/** Sends `file`, the image chosen as `kind`, to storage, and gives the key it went to: none when none was chosen. */
const sendChosen = async (kind: Kind, file: Readonly<File> | undefined): Promise<string | undefined> =>
	file === undefined ? undefined : send(kind, file);

/**
 * Sends each image chosen, then makes it the channel's. Only the keys of the images chosen go to the API, which keeps
 * an image whose key is left out. The keys are written shorthand, so each name is checked as the variable it comes
 * from.
 */
const saveImages = async (): Promise<void> => {
	const avatar = chosen('avatar');
	const banner = chosen('banner');
	if (avatar === undefined && banner === undefined) {
		throw new ImageChoiceError(NONE_CHOSEN);
	}
	const saved = await ownerOnly(async () => {
		const [avatarKey, bannerKey] = await Promise.all([sendChosen('avatar', avatar), sendChosen('banner', banner)]);
		return api.users.replaceBranding(channel.id, {
			...(avatarKey === undefined ? {} : { avatarKey }),
			...(bannerKey === undefined ? {} : { bannerKey }),
		});
	});
	fieldKey.value += 1;
	emit('saved', saved);
};

/** Why the images could not be saved, in the viewer's words. */
const reason = (error: unknown): string =>
	error instanceof ImageChoiceError ? error.message : failureMessage('The images could not be saved', error);

const { pending, problem, submit } = useSubmission(saveImages, reason);
</script>

<template>
	<section class="branding" aria-labelledby="branding-title">
		<h2 id="branding-title">Avatar and banner</h2>
		<img v-if="channel.bannerUrl" class="banner well" :src="channel.bannerUrl" alt="Your channel's banner" />
		<img v-if="channel.avatarUrl" class="avatar avatar-large" :src="channel.avatarUrl" alt="Your channel's avatar" />
		<SubmitForm label="Save images" busy-label="Uploading…" :pending="pending" :problem="problem" @submit="submit">
			<p class="secondary">Choose a new avatar, a new banner or both. An image you leave out stays as it is.</p>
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
