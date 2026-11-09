import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';

import { channel, NO_CHANNEL, ownChannel, ownProfile } from '@/api/testing/fixtures';
import { HTTP_CREATED, HTTP_OK, listing } from '@/api/testing/http';
import { harness } from '@/composables/testing';
import { provideOwnChannel, useCreateOwnChannel, useOwnChannel } from '@/composables/use-own-channel';
import { mountWithSession, visitAs } from '@/session/testing';

/** What the app asks of the API besides the viewer's channel: their profile, for the account menu, and their videos. */
const AROUND = { '/users/me': [[HTTP_OK, ownProfile()]], '/videos': [listing()] } as const;

/** Where the account menu leads, by its links' text. */
const menuLinks = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('.account-menu .panel a').map((link) => link.text());

/** How often the app asked for the viewer's channel. */
const timesAsked = (sent: readonly string[]): number =>
	sent.filter((request) => request === 'GET /users/me/channel').length;

/** Once the studio shows the viewer's channel: whether the account menu leads to it, and how often it was asked for. */
const onceTheStudioHasIt = async (
	wrapper: VueWrapper,
	sent: () => readonly string[],
): Promise<readonly [boolean, number]> => {
	await vi.waitFor(() => wrapper.get('.own-channel'));
	return [menuLinks(wrapper).includes('Your channel'), timesAsked(sent())];
};

/** What a page below the app has: the viewer's channel, shared from above it, and the way to create theirs. */
interface BelowTheApp {
	readonly own: ReturnType<typeof useOwnChannel>;
	readonly create: ReturnType<typeof useCreateOwnChannel>;
}

/** A page below a component that shares the viewer's channel, as the app does, for a viewer who has none yet. */
const belowTheApp = async (): Promise<BelowTheApp | undefined> => {
	const page = harness((): BelowTheApp => ({ own: useOwnChannel(), create: useCreateOwnChannel() }));
	const Sharing = defineComponent({
		setup: () => {
			provideOwnChannel();
			return page.render;
		},
	});
	await mountWithSession(
		{ ...ownChannel(NO_CHANNEL, [HTTP_OK, channel()]), '/channels': [[HTTP_CREATED, channel()]] },
		{ path: '/' },
		() => mount(Sharing),
	);
	return page.result();
};

describe("the viewer's channel", () => {
	it('is asked for once a visit, for the account menu and the studio to share', async () => {
		const { wrapper, sent } = await visitAs(true, '/studio', { ...ownChannel(), ...AROUND });
		await expect(onceTheStudioHasIt(wrapper, sent)).resolves.toStrictEqual([true, 1]);
	});

	it('is asked for again once the viewer creates theirs here, so the studio they go on to has it', async () => {
		const { wrapper, sent } = await visitAs(true, '/channel/new?next=/studio', {
			...ownChannel(NO_CHANNEL, [HTTP_OK, channel()]),
			'/channels': [[HTTP_CREATED, channel()]],
			...AROUND,
		});
		expect(menuLinks(wrapper)).toContain('Create your channel');
		await wrapper.get('input[name="title"]').setValue('Cold Water Club');
		await wrapper.get('input[name="handle"]').setValue('coldwaterclub');
		await wrapper.get('.create-channel form').trigger('submit');

		await expect(onceTheStudioHasIt(wrapper, sent)).resolves.toStrictEqual([true, 2]);
	});

	it('is the one they created by the time creating it is done, so the page they go on to shows it at once', async () => {
		const page = await belowTheApp();
		await page?.create({ handle: '@coldwaterclub', title: 'Cold Water Club' });
		expect(page?.own.state.value).toStrictEqual({ status: 'ready', data: channel() });
	});

	it('is not asked for while nobody is signed in', async () => {
		const { sent } = await visitAs(false, '/');
		expect(timesAsked(sent())).toBe(0);
	});
});
