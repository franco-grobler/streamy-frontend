import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, type Mock, type MockInstance, vi } from 'vitest';
import { type Router, RouterView } from 'vue-router';

import { HTTP_BAD_REQUEST, HTTP_CONFLICT, HTTP_CREATED, UNAVAILABLE } from '@/api/testing/http';
import { mountWithApi } from '@/api/testing/mount-with-api';
import type { Answer } from '@/api/testing/stub-fetch';
import { RouteName } from '@/router/routes';
import { signedOutAt, TEST_CREDENTIALS } from '@/session/testing';
import CreateAccountView from '@/views/CreateAccountView.vue';

const PROFILE = {
	id: '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b',
	createdAt: '2026-11-02T09:00:00Z',
	updatedAt: '2026-11-02T09:00:00Z',
	displayName: 'Ada Swims',
};

interface Mounted {
	readonly wrapper: VueWrapper;
	readonly router: Router;
	readonly signedIn: () => boolean;
	readonly createToken: Mock;
	/** Where the page sent the viewer once done. */
	readonly replace: MockInstance<Router['replace']>;
	/** The bodies sent to register, as JSON. */
	readonly registered: () => Promise<readonly unknown[]>;
}

const bodyOf = async (request: Request): Promise<unknown> => {
	const body: unknown = await request.json();
	return body;
};

/** Everything a field is described by (its hint, then any error), as `aria-describedby` points to it. */
const descriptionOf = (wrapper: VueWrapper, name: string): string => {
	const ids = wrapper.get(`input[name="${name}"]`).attributes('aria-describedby')?.split(' ') ?? [];
	return ids.map((id) => wrapper.get(`[id="${id}"]`).text()).join(' | ');
};

/**
 * The create-account page, registration answered with `answer` (or, `offline`, never reached), going to `next` once
 * done.
 */
const mountPage = async (answer: Answer | 'offline', next?: string): Promise<Mounted> => {
	const { router, session, createToken, plugins } = await signedOutAt('/create-account');
	const { wrapper, sentRequests } = await mountWithApi({ '/users': answer === 'offline' ? [] : [answer] }, () =>
		mount(CreateAccountView, { props: next === undefined ? {} : { next }, global: { plugins: [...plugins] } }),
	);
	return {
		wrapper,
		router,
		replace: vi.spyOn(router, 'replace'),
		signedIn: () => session.signedIn.value,
		createToken,
		registered: async () => Promise.all(sentRequests().map(async (request) => bodyOf(request))),
	};
};

/** Fills the form in, as Ada (or as `displayName`), and submits it. */
const submit = async (wrapper: VueWrapper, displayName = '  Ada Swims '): Promise<void> => {
	await wrapper.get('input[name="displayName"]').setValue(displayName);
	await wrapper.get('input[name="username"]').setValue(` ${TEST_CREDENTIALS.username} `);
	await wrapper.get('input[name="password"]').setValue(TEST_CREDENTIALS.password);
	await wrapper.get('form').trigger('submit');
	await flushPromises();
};

const CREATED: Answer = [HTTP_CREATED, PROFILE];

describe('create-account page', () => {
	it('asks for a name, a username and a new password of at least 12 characters', async () => {
		const { wrapper } = await mountPage(CREATED);

		expect(wrapper.get('input[name="password"]').attributes()).toMatchObject({
			type: 'password',
			autocomplete: 'new-password',
			minlength: '12',
		});
		expect(wrapper.findAll('label').map((label) => label.text())).toStrictEqual(['Name', 'Username', 'Password']);
	});

	it('offers to sign in instead, keeping where the viewer was headed', async () => {
		const { wrapper } = await mountPage(CREATED, '/search?q=rye');
		expect(wrapper.get('a').attributes('href')).toBe('/sign-in?next=/search?q=rye');
	});

	it('creates the account, signs in to it, and goes where the viewer was headed', async () => {
		const { wrapper, replace, signedIn, registered } = await mountPage(CREATED, '/search?q=rye');
		await submit(wrapper);

		await expect(registered()).resolves.toStrictEqual([{ ...TEST_CREDENTIALS, displayName: 'Ada Swims' }]);
		expect(signedIn()).toBe(true);
		expect(replace).toHaveBeenCalledWith('/search?q=rye');
	});

	it('goes home when the viewer was headed nowhere in particular', async () => {
		const { wrapper, replace } = await mountPage(CREATED);
		await submit(wrapper);
		expect(replace).toHaveBeenCalledWith({ name: RouteName.Home });
	});

	it.each([
		['to where the viewer was headed', '/search?q=rye', { next: '/search?q=rye' } as const],
		['with nowhere in particular to go', undefined, {} as const],
	])('hands over to the sign-in page should signing in to the new account fail, %s', async (_case, next, query) => {
		const { wrapper, router, replace, createToken } = await mountPage(CREATED, next);
		createToken.mockRejectedValue(new TypeError('Failed to fetch'));
		await submit(wrapper);
		expect(replace).toHaveBeenCalledWith({ name: RouteName.SignIn, query });
		// The sign-in page is loaded lazily: the hand-over is done once it is there, however slow the machine.
		await vi.waitFor(() => {
			expect(router.currentRoute.value.name).toBe(RouteName.SignIn);
		});
	});
});

describe('create-account page, when the account cannot be made', () => {
	it('says a taken username is taken, against the username', async () => {
		const { wrapper } = await mountPage([HTTP_CONFLICT, { message: 'The username is already taken.' }]);
		await submit(wrapper);

		expect(wrapper.get('input[name="username"]').attributes('aria-invalid')).toBe('true');
		expect(descriptionOf(wrapper, 'username')).toBe(
			"What you sign in with. | That username is taken. If it's yours, sign in below; if not, try another.",
		);
	});

	it('says what the API found wrong, against each field it named', async () => {
		const { wrapper } = await mountPage([
			HTTP_BAD_REQUEST,
			{ message: 'The request body failed validation.', fields: { displayName: ['must not be blank'] } },
		]);
		await submit(wrapper);

		expect(wrapper.get('[role="alert"]').text()).toBe('Some details need changing.');
		expect(wrapper.get('.field-error').text()).toBe('must not be blank');
	});
});

describe('create-account page, when the account cannot be made for another reason', () => {
	it('asks for a name, without asking the API, when the name is nothing but spaces', async () => {
		const { wrapper, registered } = await mountPage(CREATED);
		await submit(wrapper, '   ');

		expect(wrapper.get('[role="alert"]').text()).toBe('Some details need changing.');
		expect(descriptionOf(wrapper, 'displayName')).toBe('Shown with what you post. | Enter a name.');
		await expect(registered()).resolves.toStrictEqual([]);
	});

	it.each([
		['the API could not make it', UNAVAILABLE, 'Your account could not be created. Try again in a moment.'],
		['it never reached the API', 'offline', 'Your account could not be created. Check your connection and try again.'],
	] as const)('says so when %s', async (_case, answer, message) => {
		const { wrapper, signedIn } = await mountPage(answer);
		await submit(wrapper);

		expect(wrapper.get('[role="alert"]').text()).toBe(message);
		expect(signedIn()).toBe(false);
	});

	it('does not call an account it made and signed in to a failure when the next page fails to load', async () => {
		const { wrapper, router, signedIn } = await mountPage(CREATED, '/search?q=rye');
		vi.spyOn(router, 'replace').mockRejectedValue(new Error('Failed to fetch dynamically imported module'));
		await submit(wrapper);

		expect(signedIn()).toBe(true);
		expect(wrapper.get('[role="alert"]').text()).toBe(
			"You're signed in, but the next page didn't load. Reload to try again.",
		);
	});
});

describe('create-account page, reached by its address', () => {
	it('takes where to go next from the address', async () => {
		const { plugins } = await signedOutAt('/create-account?next=%2Fprivate');
		const { wrapper } = await mountWithApi({}, () => mount(RouterView, { global: { plugins: [...plugins] } }));
		expect(wrapper.get('a').attributes('href')).toBe('/sign-in?next=/private');
	});
});
