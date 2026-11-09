import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { channel, ownProfile } from '@/api/testing/fixtures';
import { HTTP_BAD_REQUEST, HTTP_FORBIDDEN, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type Answer, type Routes, stubFetch } from '@/api/testing/stub-fetch';
import { choose, failureHeading, replacedAfter, storageTarget, submitForm } from '@/components/testing';
import { RouteName } from '@/router/routes';
import { formProblem, type MountedWithSession } from '@/session/testing';
import StudioChannelView from '@/views/StudioChannelView.vue';
import { mountSignedIn } from '@/views/testing';

const CHANNEL = {
	...channel(),
	description: 'Swims in cold water.',
	keywords: ['swimming', 'sea'],
	links: [{ title: 'Shop', url: 'https://shop.test/' }],
};
const CHANNEL_PATH = `/channels/${CHANNEL.id}`;
const LOADED: Answer = [HTTP_OK, CHANNEL];

const PROFILE: Routes = { '/users/me': [[HTTP_OK, ownProfile()]] };

/**
 * The channel settings page, signed in with CHANNEL remembered: the API answers for the channel (loading it, then
 * saving it) with `answers` in turn, and the rest from `routes`.
 */
const mountPage = async (answers: readonly Answer[], routes: Routes = {}): Promise<MountedWithSession> => {
	vi.stubGlobal('fetch', stubFetch([HTTP_OK], [HTTP_OK]).fetch);
	return mountSignedIn({ ...PROFILE, [CHANNEL_PATH]: answers, ...routes }, () => mount(StudioChannelView), CHANNEL.id);
};

const valueOf = (wrapper: VueWrapper, name: string): string =>
	wrapper.get<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`).element.value;

/** Presses "Add a link" `count` times, each after the last, as someone would. */
const addLinks = async (wrapper: VueWrapper, count: number): Promise<void> => {
	if (count > 0) {
		await wrapper.findAll('button.quiet').at(-1)?.trigger('click');
		await addLinks(wrapper, count - 1);
	}
};

describe('channel settings', () => {
	it('shows the channel details to edit', async () => {
		const { wrapper } = await mountPage([LOADED]);

		expect(valueOf(wrapper, 'title')).toBe('Cold Water Club');
		expect(valueOf(wrapper, 'description')).toBe('Swims in cold water.');
		expect(valueOf(wrapper, 'keywords')).toBe('swimming, sea');
		expect([valueOf(wrapper, 'link-title-0'), valueOf(wrapper, 'link-url-0')]).toStrictEqual([
			'Shop',
			'https://shop.test/',
		]);
	});

	it('sends someone whose channel the studio does not know there first', async () => {
		const { wrapper } = await mountSignedIn(PROFILE, () => mount(StudioChannelView));

		expect(wrapper.get('section').text()).toContain('The studio does not know your channel yet.');
		expect(wrapper.find('form').exists()).toBe(false);
	});

	it('says when the channel could not be loaded', async () => {
		const { wrapper } = await mountPage([UNAVAILABLE]);

		expect(failureHeading(wrapper)).toBe('The channel could not be loaded');
	});
});

describe('channel settings, the details', () => {
	it('saves them, links and all', async () => {
		const updated = { ...CHANNEL, title: 'Cold Water' };
		const { wrapper, sentBodies } = await mountPage([LOADED, [HTTP_OK, updated]]);
		await wrapper.get('textarea').setValue(' Cold water, all year. ');
		await wrapper.get('button.quiet').trigger('click');
		await wrapper.findAll('button.quiet').at(-1)?.trigger('click');
		await submitForm(wrapper, {
			title: ' Cold Water ',
			keywords: 'sea',
			'link-title-0': 'Club',
			'link-url-0': 'https://club.test/',
		});

		await expect(sentBodies()).resolves.toStrictEqual([
			{
				title: 'Cold Water',
				description: 'Cold water, all year.',
				keywords: ['sea'],
				links: [{ title: 'Club', url: 'https://club.test/' }],
			},
		]);
		expect(wrapper.get('[role="status"]').text()).toBe('Channel details saved.');
	});

	it('takes up to ten links', async () => {
		const { wrapper } = await mountPage([[HTTP_OK, channel()]]);
		expect(wrapper.text()).toContain('No links yet.');
		await addLinks(wrapper, 10);

		expect(wrapper.findAll('[name^="link-url-"]')).toHaveLength(10);
		expect(wrapper.text()).not.toContain('Add a link');
	});

	it('says what went wrong', async () => {
		const { wrapper } = await mountPage([
			LOADED,
			[HTTP_BAD_REQUEST, { message: 'Bad.', fields: { title: ['taken'] } }],
		]);
		await submitForm(wrapper, {});

		expect(formProblem(wrapper)).toBe('Some details need changing.');
	});
});

const BRANDING_PATH = `${CHANNEL_PATH}/branding`;
const AVATAR = new File(['png'], 'me.png', { type: 'image/png' });
const BANNER = new File(['webp'], 'sea.webp', { type: 'image/webp' });
const target = (kind: string): Answer => storageTarget(`branding/${kind}`);

type Images = Readonly<Partial<Record<'avatar' | 'banner', File>>>;

/** Chooses the images given, by kind, leaving the other field as it is, and saves them. */
const saveImages = async (wrapper: VueWrapper, images: Images): Promise<void> => {
	await Promise.all(
		Object.entries(images).map(async ([kind, file]: readonly [string, File]) =>
			choose(wrapper, `input[name="${kind}"]`, file),
		),
	);
	await wrapper.findAll('form').at(-1)?.trigger('submit');
	await flushPromises();
};

const BOTH: Images = { avatar: AVATAR, banner: BANNER };
const AVATAR_UPLOAD = { kind: 'avatar', contentType: 'image/png', sizeBytes: AVATAR.size } as const;
const BANNER_UPLOAD = { kind: 'banner', contentType: 'image/webp', sizeBytes: BANNER.size } as const;
/** The channel as the API answers once its images are replaced. */
const BRANDED = {
	...CHANNEL,
	avatarUrl: 'https://cdn.streamy.test/new-avatar.png',
	bannerUrl: 'https://cdn.streamy.test/banner.webp',
};

/** Where the images the page shows come from: the banner's, then the avatar's. */
const shownImages = (wrapper: VueWrapper): readonly (string | undefined)[] =>
	wrapper.findAll('img').map((image) => image.attributes('src'));

/**
 * The channel settings page once `images` are chosen and saved: the API hands out somewhere in storage for each image
 * from `targets` in turn, then answers with `branded`, the channel with its new images.
 */
const brand = async (images: Images, targets: readonly Answer[], branded: unknown): Promise<MountedWithSession> => {
	const mounted = await mountPage([LOADED], {
		[`${BRANDING_PATH}/uploads`]: targets,
		[BRANDING_PATH]: [[HTTP_OK, branded]],
	});
	await saveImages(mounted.wrapper, images);
	return mounted;
};

describe('channel settings, the avatar and banner', () => {
	it("sends both images to storage, then makes them the channel's", async () => {
		const { wrapper, sentBodies } = await brand(BOTH, [target('avatar'), target('banner')], BRANDED);

		await expect(sentBodies()).resolves.toStrictEqual([
			AVATAR_UPLOAD,
			BANNER_UPLOAD,
			{ avatarKey: 'branding/avatar', bannerKey: 'branding/banner' },
		]);
		expect(shownImages(wrapper)).toStrictEqual([BRANDED.bannerUrl, BRANDED.avatarUrl]);
		// The form no longer holds the images it saved.
		expect(
			['avatar', 'banner'].map((name) => wrapper.get<HTMLInputElement>(`[name="${name}"]`).element.files),
		).toStrictEqual([expect.objectContaining({ length: 0 }), expect.objectContaining({ length: 0 })]);
	});

	it.each([
		['an image of another kind', new File(['gif'], 'me.gif', { type: 'image/gif' })],
		['an avatar over 6 MB', new File([new Uint8Array(6_291_457)], 'me.png', { type: 'image/png' })],
	])('turns down %s', async (_case, avatar) => {
		const { wrapper } = await mountPage([LOADED], { [`${BRANDING_PATH}/uploads`]: [target('banner')] });
		await saveImages(wrapper, { avatar, banner: BANNER });

		expect(formProblem(wrapper)).toBe(
			'An avatar is a JPEG, PNG or WebP image of at most 6 MB; a banner, of at most 10 MB.',
		);
	});
});

describe('channel settings, one image alone', () => {
	it.each([
		{
			kind: 'avatar',
			images: { avatar: AVATAR },
			upload: AVATAR_UPLOAD,
			keys: { avatarKey: 'branding/avatar' },
			// The channel has no banner, and still has none.
			shown: [BRANDED.avatarUrl],
		},
		{
			kind: 'banner',
			images: { banner: BANNER },
			upload: BANNER_UPLOAD,
			keys: { bannerKey: 'branding/banner' },
			// The avatar it had stays.
			shown: [BRANDED.bannerUrl, CHANNEL.avatarUrl],
		},
	] as const)('replaces the $kind alone, sending only that image', async ({ kind, images, upload, keys, shown }) => {
		const branded = { ...CHANNEL, [`${kind}Url`]: BRANDED[`${kind}Url`] };
		const { wrapper, sentBodies } = await brand(images, [target(kind)], branded);

		await expect(sentBodies()).resolves.toStrictEqual([upload, keys]);
		expect(shownImages(wrapper)).toStrictEqual(shown);
	});
});

describe('channel settings, when the images cannot be saved', () => {
	it('asks for an image, sending nothing, when none is chosen', async () => {
		const { wrapper, sentRequests } = await mountPage([LOADED]);
		await saveImages(wrapper, {});

		expect(formProblem(wrapper)).toBe('Choose an avatar, a banner or both.');
		expect(sentRequests()).toHaveLength(2);
	});

	it('says when they could not be saved', async () => {
		const { wrapper } = await mountPage([LOADED], {
			[`${BRANDING_PATH}/uploads`]: [UNAVAILABLE, UNAVAILABLE],
		});
		await saveImages(wrapper, BOTH);

		expect(formProblem(wrapper)).toBe('The images could not be saved. Try again in a moment.');
	});

	it('takes the viewer back to the studio, to say which channel is theirs, when the channel is not', async () => {
		const { wrapper, router } = await mountPage([LOADED], {
			// Both images ask for somewhere to go at once, and both are refused.
			[`${BRANDING_PATH}/uploads`]: [
				[HTTP_FORBIDDEN, {}],
				[HTTP_FORBIDDEN, {}],
			],
		});

		await expect(replacedAfter(router, async () => saveImages(wrapper, BOTH))).resolves.toStrictEqual([
			{ name: RouteName.Studio },
		]);
	});
});
