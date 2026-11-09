import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { channel } from '@/api/testing/fixtures';
import { HTTP_BAD_REQUEST, HTTP_FORBIDDEN, UNAVAILABLE } from '@/api/testing/http';
import { type MountedWithApi, mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import ChannelDetailsForm from '@/components/ChannelDetailsForm.vue';
import { pressButton, replacedAfter, submitForm } from '@/components/testing';
import { formProblem, mountWithSession } from '@/session/testing';

const CHANNEL = {
	...channel(),
	links: [
		{ title: 'Shop', url: 'https://shop.test/' },
		{ title: 'Club', url: 'https://club.test/' },
	],
};
const CHANNEL_PATH = `/channels/${CHANNEL.id}`;

/** Where the form is mounted: in the document, so focus can be followed. */
const IN_DOCUMENT = { props: { channel: CHANNEL }, attachTo: document.body };

/** The details form, the API answering a save with `answers` in turn. */
const mountForm = async (answers: readonly Answer[] = []): Promise<MountedWithApi> =>
	mountWithApi({ [CHANNEL_PATH]: answers }, () => mount(ChannelDetailsForm, IN_DOCUMENT));

/** What the field named `name` says is wrong with it, if anything. */
const errorOf = (wrapper: VueWrapper, name: string): string | undefined => {
	const error = wrapper
		.findAll('.form-field')
		.find((field) => field.find(`[name="${name}"]`).exists())
		?.find('.field-error');
	return error?.exists() === true ? error.text() : undefined;
};

describe('channel details, checked before sending', () => {
	it.each([
		['a blank name', { typed: { title: '  ' }, name: 'title' }, 'Enter a name.'],
		[
			'a keyword over 50 characters',
			{ typed: { keywords: 'x'.repeat(51) }, name: 'keywords' },
			'Use at most 20 keywords, each of at most 50 characters.',
		],
		[
			'more than 20 keywords',
			{ typed: { keywords: Array.from({ length: 21 }, (_none, at) => `k${String(at)}`).join(', ') }, name: 'keywords' },
			'Use at most 20 keywords, each of at most 50 characters.',
		],
		['a link with no name', { typed: { 'link-title-1': ' ' }, name: 'link-title-1' }, 'Name the link.'],
		[
			'a link address that is not one',
			{ typed: { 'link-url-1': 'club' }, name: 'link-url-1' },
			'Enter the whole address, such as https://example.com.',
		],
	] as const)(
		'says what is wrong with %s against its field, sending nothing',
		async (_case, { typed, name }, needed) => {
			const { wrapper, sentRequests } = await mountForm();
			await submitForm(wrapper, typed);

			expect(errorOf(wrapper, name)).toBe(needed);
			expect(sentRequests()).toHaveLength(0);
			wrapper.unmount();
		},
	);
});

describe('channel details, when the API refuses them', () => {
	it('says a failure no field explains in one sentence', async () => {
		const { wrapper } = await mountForm([UNAVAILABLE]);
		await submitForm(wrapper);

		// Above the form, with no field blamed.
		expect([formProblem(wrapper), wrapper.find('.field-error').exists()]).toStrictEqual([
			"The channel's details could not be saved. Try again in a moment.",
			false,
		]);
		wrapper.unmount();
	});

	it("says what it found wrong with a link against that link's row, which keeps it as rows above go", async () => {
		const refused: Answer = [HTTP_BAD_REQUEST, { message: 'Invalid.', fields: { 'links.1.url': ['must be a URL'] } }];
		const { wrapper } = await mountForm([refused]);
		await submitForm(wrapper);
		expect([errorOf(wrapper, 'link-url-0'), errorOf(wrapper, 'link-url-1')]).toStrictEqual([
			undefined,
			'must be a URL',
		]);
		await pressButton(wrapper, 'Remove link 1');

		expect(errorOf(wrapper, 'link-url-0')).toBe('must be a URL');
		wrapper.unmount();
	});

	it('says so above the form, and stays on the page, when Streamy refuses them', async () => {
		const { wrapper, router } = await mountWithSession({ [CHANNEL_PATH]: [[HTTP_FORBIDDEN, {}]] }, { path: '/' }, () =>
			mount(ChannelDetailsForm, { props: { channel: CHANNEL } }),
		);

		await expect(replacedAfter(router, async () => submitForm(wrapper))).resolves.toBeUndefined();
		expect(formProblem(wrapper)).toBe("The channel's details could not be saved. Try again in a moment.");
	});
});

describe('channel details, removing a link', () => {
	it('moves focus to the row that takes its place', async () => {
		const { wrapper } = await mountForm();
		await pressButton(wrapper, 'Remove link 1');

		expect(document.activeElement).toBe(wrapper.get('[name="link-title-0"]').element);
		expect(wrapper.get<HTMLInputElement>('[name="link-title-0"]').element.value).toBe('Club');
		wrapper.unmount();
	});

	it('moves focus to "Add a link" when it was the last', async () => {
		const { wrapper } = await mountForm();
		await pressButton(wrapper, 'Remove link 2');

		expect(document.activeElement?.textContent.trim()).toBe('Add a link');
		wrapper.unmount();
	});
});
