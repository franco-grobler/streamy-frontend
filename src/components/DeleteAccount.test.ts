import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, type MockInstance, vi } from 'vitest';
import type { Router } from 'vue-router';

import { ownProfile, viewerPreferences } from '@/api/testing/fixtures';
import {
	HTTP_ACCEPTED,
	HTTP_FORBIDDEN,
	HTTP_OK,
	HTTP_UNAUTHORIZED,
	HTTP_UNPROCESSABLE,
	UNAVAILABLE,
} from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import App from '@/App.vue';
import DeleteAccount from '@/components/DeleteAccount.vue';
import { RouteName } from '@/router/routes';
import { formProblem, type MountedWithSession, mountWithSession, TEST_CREDENTIALS } from '@/session/testing';

const DELETION = '/auth/account/deletion';
const ACCEPTED: Answer = [
	HTTP_ACCEPTED,
	{ message: 'The account is being deleted. Its data is erased from every module shortly.' },
];

/** The API refusing with `status`, as the auth service does: an RFC 9457 problem document. */
const problem = (status: number, detail: string): Answer => [status, { title: 'Refused', status, detail }];

/** The API's answer to a password that is not the account's. */
const WRONG_PASSWORD = problem(HTTP_FORBIDDEN, 'the password is incorrect');

/** The password field in the open dialog. */
const PASSWORD_FIELD = 'dialog[open] input[name="password"]';

interface Deleting extends MountedWithSession {
	readonly replace: MockInstance<Router['replace']>;
	/** Whether the viewer is still signed in and was sent nowhere, as when the account was not deleted. */
	readonly stayed: () => boolean;
}

/** Opens the deletion's dialog in `wrapper` and types `password` to confirm. */
const typeToConfirm = async (wrapper: MountedWithSession['wrapper'], password: string): Promise<void> => {
	await wrapper.get('button[aria-haspopup="dialog"]').trigger('click');
	await wrapper.get(PASSWORD_FIELD).setValue(password);
};

/**
 * The deletion on the account settings, signed in, with deleting answered by `answer`: asked for, with `password` typed
 * to confirm, and confirmed with the button, or with Enter in the field when `byEnter`.
 */
const deleteWith = async (password: string, answer: Answer = ACCEPTED, byEnter = false): Promise<Deleting> => {
	const mounted = await mountWithSession({ [DELETION]: [answer] }, { path: '/settings/account' }, () =>
		// Attached to the document, so the dialog can open.
		mount(DeleteAccount, { attachTo: document.body }),
	);
	const replace = vi.spyOn(mounted.router, 'replace');
	const { wrapper } = mounted;
	await typeToConfirm(wrapper, password);
	await (byEnter
		? wrapper.get('dialog[open] form').trigger('submit')
		: wrapper.get('dialog[open] button.confirm').trigger('click'));
	await flushPromises();
	return { ...mounted, replace, stayed: () => mounted.session.signedIn.value && replace.mock.calls.length === 0 };
};

/** What the dialog says against the password, if anything. */
const passwordError = (wrapper: MountedWithSession['wrapper']): string | undefined =>
	wrapper.find('dialog[open] .field-error').exists() ? wrapper.get('dialog[open] .field-error').text() : undefined;

describe('deleting the account', () => {
	it('asks for the password in a dialog, as the one browsers fill in for signing in', async () => {
		const { wrapper } = await deleteWith('');
		const field = wrapper.get(PASSWORD_FIELD);

		expect(wrapper.get('dialog[open] .dialog-title').text()).toBe('Delete your account?');
		expect(field.attributes('type')).toBe('password');
		expect(field.attributes('autocomplete')).toBe('current-password');
	});

	it('sends nothing without the password, saying so against the field', async () => {
		const { wrapper, sent, session } = await deleteWith('');

		expect(passwordError(wrapper)).toBe('Enter your password.');
		expect(sent()).toStrictEqual([]);
		expect(session.signedIn.value).toBe(true);
	});

	it('deletes it with the password, signs out and goes home', async () => {
		const { sent, sentBodies, session, replace } = await deleteWith(TEST_CREDENTIALS.password);

		expect(sent()).toStrictEqual([`POST ${DELETION}`]);
		await expect(sentBodies()).resolves.toStrictEqual([{ password: TEST_CREDENTIALS.password }]);
		expect(replace).toHaveBeenCalledExactlyOnceWith({ name: RouteName.Home });
		// Signed out once home, the home page being loaded lazily: ending the session here would send them to sign in.
		await vi.waitFor(() => {
			expect(session.signedIn.value).toBe(false);
		});
	});

	it('is confirmed with Enter in the field too, sending the password as typed', async () => {
		const { sentBodies } = await deleteWith(' spaced out ', ACCEPTED, true);
		await expect(sentBodies()).resolves.toStrictEqual([{ password: ' spaced out ' }]);
	});

	it('can be kept, closing the dialog without sending anything', async () => {
		const { wrapper, sent } = await deleteWith('');
		await wrapper.get('dialog[open] button.keep').trigger('click');

		expect(wrapper.find('dialog[open]').exists()).toBe(false);
		expect(sent()).toStrictEqual([]);
	});
});

describe('a deletion the API refuses', () => {
	it('says against the field that the password is not the account’s, and stays signed in', async () => {
		const { wrapper, stayed } = await deleteWith('not the password', WRONG_PASSWORD);

		expect(passwordError(wrapper)).toBe("That password isn't right.");
		expect(wrapper.get(PASSWORD_FIELD).attributes('aria-invalid')).toBe('true');
		expect(wrapper.find('dialog[open] [role="alert"]').exists()).toBe(false);
		expect(stayed()).toBe(true);
	});

	it.each([
		{ answered: 'a refused session (401)', answer: problem(HTTP_UNAUTHORIZED, 'the access token has expired') },
		{ answered: 'a refused request (422)', answer: problem(HTTP_UNPROCESSABLE, 'the request failed validation') },
		{ answered: 'a failure', answer: UNAVAILABLE },
	] as const)('says it could not be deleted after $answered, without blaming the password', async ({ answer }) => {
		const { wrapper, stayed } = await deleteWith(TEST_CREDENTIALS.password, answer);

		expect(formProblem(wrapper)).toBe('Your account could not be deleted. Try again in a moment.');
		expect(passwordError(wrapper)).toBeUndefined();
		expect(stayed()).toBe(true);
	});

	it('forgets the password and what was wrong with it once kept', async () => {
		const { wrapper } = await deleteWith('not the password', WRONG_PASSWORD);
		await wrapper.get('dialog[open] button.keep').trigger('click');
		await wrapper.get('button[aria-haspopup="dialog"]').trigger('click');

		expect(wrapper.get<HTMLInputElement>(PASSWORD_FIELD).element.value).toBe('');
		expect(passwordError(wrapper)).toBeUndefined();
	});
});

describe('deleting the account, in the app', () => {
	it('says on the page it lands on that the account is being deleted, until the viewer moves on', async () => {
		const profile: Answer = [HTTP_OK, ownProfile()];
		const { wrapper, router } = await mountWithSession(
			{
				'/users/me': [profile, profile],
				'/users/me/preferences': [[HTTP_OK, viewerPreferences()]],
				[DELETION]: [ACCEPTED],
			},
			{ path: '/settings/account' },
			() => mount(App, { attachTo: document.body }),
		);
		await typeToConfirm(wrapper, TEST_CREDENTIALS.password);
		await wrapper.get('dialog[open] button.confirm').trigger('click');
		await flushPromises();

		expect(router.currentRoute.value.name).toBe(RouteName.Home);
		expect(wrapper.get('[role="status"].page-notice').text()).toBe(
			'Your account is being deleted. This can take a few minutes.',
		);
		await router.push({ name: RouteName.SignIn });
		expect(wrapper.find('.page-notice').exists()).toBe(false);
	});
});
