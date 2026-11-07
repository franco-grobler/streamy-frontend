import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { RouterView } from 'vue-router';

import { HTTP_BAD_REQUEST, HTTP_CONFLICT, HTTP_CREATED, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import { RouteName } from '@/router/routes';
import { routerAt } from '@/router/testing';
import { type FormPage, formProblem, testSession } from '@/session/testing';
import CreateChannelView from '@/views/CreateChannelView.vue';

const CHANNEL = {
	id: '0b5f3c8e-8a59-4d8e-9a3f-2f0f4b6c1d2e',
	createdAt: '2026-11-02T09:00:00Z',
	updatedAt: '2026-11-02T09:00:00Z',
	handle: '@coldwaterclub',
	title: 'Cold Water Club',
};
const CREATED: Answer = [HTTP_CREATED, CHANNEL];

/**
 * The create-channel page, its request answered with `answer` (or, `offline`, never reached), going to `next` once
 * done.
 */
const mountPage = async (answer: Answer | 'offline', next?: string): Promise<FormPage> => {
	const router = await routerAt('/');
	const { wrapper, sentBodies } = await mountWithApi({ '/channels': answer === 'offline' ? [] : [answer] }, () =>
		mount(CreateChannelView, { props: next === undefined ? {} : { next }, global: { plugins: [router] } }),
	);
	return {
		wrapper,
		replace: vi.spyOn(router, 'replace'),
		sentBodies,
	};
};

/** Names the channel (`title`), gives it `handle`, and submits the form. */
const submit = async (wrapper: VueWrapper, handle = 'coldwaterclub', title = ' Cold Water Club '): Promise<void> => {
	await wrapper.get('input[name="title"]').setValue(title);
	await wrapper.get('input[name="handle"]').setValue(handle);
	await wrapper.get('form').trigger('submit');
	await flushPromises();
};

describe('create-channel page', () => {
	it('asks for a handle as the API takes it, with the @ optional', async () => {
		const { wrapper } = await mountPage(CREATED);
		expect(wrapper.get('input[name="handle"]').attributes()).toMatchObject({
			pattern: String.raw`@?[A-Za-z0-9._\-]{3,30}`,
			maxlength: '31',
			autocapitalize: 'none',
		});
	});

	it.each([
		['coldwaterclub', '/search?q=rye', '/search?q=rye'],
		['@coldwaterclub', undefined, { name: RouteName.Channel, params: { handle: '@coldwaterclub' } } as const],
	])('creates the channel for handle %s, and carries on: to its page by default', async (handle, next, destination) => {
		const { wrapper, replace, sentBodies } = await mountPage(CREATED, next);
		await submit(wrapper, handle);

		await expect(sentBodies()).resolves.toStrictEqual([{ handle: '@coldwaterclub', title: 'Cold Water Club' }]);
		expect(replace).toHaveBeenCalledWith(destination);
	});

	it('is reached by its address, taking where to go next from it', async () => {
		const { session } = await testSession(true);
		const router = await routerAt('/channel/new?next=%2Fprivate', session);
		const { wrapper } = await mountWithApi({}, () => mount(RouterView, { global: { plugins: [router] } }));
		expect(wrapper.get('h1').text()).toBe('Create your channel');
	});
});

describe('create-channel page, when the channel cannot be made', () => {
	it.each([
		['taken', 'That handle is taken. Try another.'],
		['reserved', 'That handle is reserved. Try another.'],
		['recently-released', 'That handle was given up recently, and cannot be claimed again yet. Try another.'],
		['invalid', 'A handle is 3 to 30 letters, digits, dots, dashes or underscores.'],
		['trademarked', "That handle can't be used. Try another."],
	])('says a %s handle cannot be had, against the handle', async (reason, message) => {
		const { wrapper } = await mountPage([HTTP_CONFLICT, { message: 'the handle is unavailable', reason }]);
		await submit(wrapper);

		expect(wrapper.get('input[name="handle"]').attributes('aria-invalid')).toBe('true');
		expect(wrapper.get('.field-error').text()).toBe(message);
	});

	it('asks for a channel name, without asking the API, when the name is nothing but spaces', async () => {
		const { wrapper, sentBodies } = await mountPage(CREATED);
		await submit(wrapper, 'coldwaterclub', '   ');

		expect([wrapper.get('.field-error').text(), formProblem(wrapper)]).toStrictEqual([
			'Enter a channel name.',
			'Some details need changing.',
		]);
		await expect(sentBodies()).resolves.toStrictEqual([]);
	});
});

describe('create-channel page, when something else goes wrong', () => {
	it.each([
		[
			'the viewer already has a channel',
			[HTTP_CONFLICT, { message: 'you already have a channel' }] as const,
			'You already have a channel.',
		],
		[
			'the API names a field',
			[HTTP_BAD_REQUEST, { message: 'Invalid.', fields: { title: ['must not be blank'] } }] as const,
			'Some details need changing.',
		],
		['the API cannot make it', UNAVAILABLE, 'Your channel could not be created. Try again in a moment.'],
		[
			'it never reaches the API',
			'offline' as const,
			'Your channel could not be created. Check your connection and try again.',
		],
	])('says so above the form when %s', async (_case, answer, message) => {
		const { wrapper } = await mountPage(answer);
		await submit(wrapper);
		expect(formProblem(wrapper)).toBe(message);
	});

	it('does not call a channel it made a failure when the next page fails to load', async () => {
		const { wrapper, replace, sentBodies } = await mountPage(CREATED);
		replace.mockRejectedValue(new Error('Failed to fetch dynamically imported module'));
		await submit(wrapper);

		await expect(sentBodies()).resolves.toHaveLength(1);
		expect(formProblem(wrapper)).toBe("Your channel is made, but the next page didn't load. Reload to try again.");
	});
});
