import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { type Router, RouterView } from 'vue-router';
import { ZodError } from 'zod';

import { ApiError } from '@/api/api-error';
import { HTTP_UNAUTHORIZED, HTTP_UNAVAILABLE } from '@/api/testing/http';
import { routerAt } from '@/router/testing';
import { createSessionPlugin } from '@/session/plugin';
import { TEST_CREDENTIALS, type TestSession, testSession } from '@/session/testing';
import SignInView from '@/views/SignInView.vue';

interface Mounted extends TestSession {
	readonly wrapper: VueWrapper;
	readonly router: Router;
}

/** The sign-in page, at the sign-in route, sending the viewer to `next` once signed in. */
const mountSignIn = async (next?: string): Promise<Mounted> => {
	const router = await routerAt('/sign-in');
	const { session, createToken } = await testSession();
	const wrapper = mount(SignInView, {
		props: next === undefined ? {} : { next },
		global: { plugins: [router, createSessionPlugin(session)] },
	});
	return { wrapper, router, session, createToken };
};

interface Entry {
	readonly username: string;
	readonly password: string;
	readonly remember?: boolean;
}

/** Fills the form in and submits it. */
const submit = async (wrapper: VueWrapper, { username, password, remember = false }: Entry): Promise<void> => {
	await wrapper.get('input[name="username"]').setValue(username);
	await wrapper.get('input[name="password"]').setValue(password);
	await wrapper.get('input[name="remember"]').setValue(remember);
	await wrapper.get('form').trigger('submit');
	await flushPromises();
};

describe('sign-in page', () => {
	it('asks for a username and a password, as password managers expect', async () => {
		const { wrapper } = await mountSignIn();

		expect(wrapper.get('input[name="username"]').attributes()).toMatchObject({ autocomplete: 'username' });
		expect(wrapper.get('input[name="password"]').attributes()).toMatchObject({
			type: 'password',
			autocomplete: 'current-password',
		});
	});

	it('signs in with the trimmed username', async () => {
		const { wrapper, session, createToken } = await mountSignIn('/search?q=rye');
		await submit(wrapper, { username: '  ada ', password: 'correct horse battery' });

		expect(createToken).toHaveBeenCalledWith(TEST_CREDENTIALS);
		expect(session.signedIn.value).toBe(true);
	});

	it('goes home when the viewer was headed nowhere in particular', async () => {
		const { wrapper, router } = await mountSignIn();
		await submit(wrapper, { username: 'ada', password: 'correct horse battery' });
		await vi.waitFor(() => {
			expect(router.currentRoute.value.fullPath).toBe('/');
		});
	});

	it('keeps the session on the device when asked', async () => {
		const { wrapper, session } = await mountSignIn();
		const signIn = vi.spyOn(session, 'signIn');
		await submit(wrapper, { username: 'ada', password: 'correct horse battery', remember: true });
		expect(signIn).toHaveBeenCalledWith('ada', 'correct horse battery', true);
	});
});

/** The page's message, once it has one. */
const problem = (wrapper: VueWrapper): string => wrapper.get('[role="alert"]').text();

describe('sign-in page, when signing in fails', () => {
	it('says the username and password match no account, when the API refuses them', async () => {
		const { wrapper, createToken, session } = await mountSignIn();
		createToken.mockRejectedValue(
			new ApiError(HTTP_UNAUTHORIZED, { title: 'Unauthorized', status: HTTP_UNAUTHORIZED }),
		);
		await submit(wrapper, TEST_CREDENTIALS);

		expect(problem(wrapper)).toBe("That username and password don't match an account.");
		expect(session.signedIn.value).toBe(false);
	});

	it('says a password too short to be anyone’s matches no account, without asking the API', async () => {
		const { wrapper, createToken } = await mountSignIn();
		await submit(wrapper, { username: 'ada', password: 'short' });

		expect(problem(wrapper)).toBe("That username and password don't match an account.");
		expect(createToken).not.toHaveBeenCalled();
	});
});

describe('sign-in page, when signing in fails for another reason', () => {
	it.each([
		['the API is unavailable', (): Error => new ApiError(HTTP_UNAVAILABLE, { title: 'Unavailable' })],
		// The answer's own check failing: the credentials were right, the answer was not what the client expects.
		['the API answers in a shape the client does not expect', (): Error => new ZodError([])],
	])('asks to try again in a moment, not to check the credentials, when %s', async (_case, failure) => {
		const { wrapper, createToken } = await mountSignIn();
		createToken.mockRejectedValue(failure());
		await submit(wrapper, TEST_CREDENTIALS);

		expect(problem(wrapper)).toBe('Signing in failed. Try again in a moment.');
	});

	it('says when it could not reach the API', async () => {
		const { wrapper, createToken } = await mountSignIn();
		createToken.mockRejectedValue(new TypeError('Failed to fetch'));
		await submit(wrapper, { username: 'ada', password: 'correct horse battery' });

		expect(problem(wrapper)).toBe('Signing in failed. Check your connection and try again.');
	});

	it('does not call a sign-in that worked a failure when the next page fails to load', async () => {
		const { wrapper, router, session } = await mountSignIn('/search?q=rye');
		vi.spyOn(router, 'replace').mockRejectedValue(new Error('Failed to fetch dynamically imported module'));
		await submit(wrapper, TEST_CREDENTIALS);

		expect(session.signedIn.value).toBe(true);
		expect(problem(wrapper)).toBe("You're signed in, but the next page didn't load. Reload to try again.");
	});

	it('signs in once however often the form is sent while it does', async () => {
		const { wrapper, createToken } = await mountSignIn();
		await wrapper.get('input[name="username"]').setValue('ada');
		await wrapper.get('input[name="password"]').setValue('correct horse battery');
		await wrapper.get('form').trigger('submit');
		await wrapper.get('form').trigger('submit');

		expect(wrapper.get('button').text()).toBe('Signing in…');
		await flushPromises();
		expect(createToken).toHaveBeenCalledOnce();
	});
});

describe('sign-in page, reached by its address', () => {
	it('goes where the viewer was headed, as the address says, though it needs an account', async () => {
		const { session } = await testSession();
		const router = await routerAt('/sign-in?next=%2Fprivate', session);
		const wrapper = mount(RouterView, { global: { plugins: [router, createSessionPlugin(session)] } });
		await flushPromises();
		await submit(wrapper, TEST_CREDENTIALS);

		await vi.waitFor(() => {
			expect(router.currentRoute.value.fullPath).toBe('/private');
		});
	});
});
