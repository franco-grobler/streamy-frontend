import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, type MockInstance, vi } from 'vitest';
import type { Router } from 'vue-router';

import { ownProfile, viewerPreferences } from '@/api/testing/fixtures';
import { HTTP_ACCEPTED, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import { type Answer, callsOf } from '@/api/testing/stub-fetch';
import App from '@/App.vue';
import DeleteAccount from '@/components/DeleteAccount.vue';
import { RouteName } from '@/router/routes';
import { formProblem, type MountedWithSession, mountWithSession } from '@/session/testing';

const ACCEPTED: Answer = [HTTP_ACCEPTED, { message: 'Account deletion accepted.' }];

interface Deleting extends MountedWithSession {
	readonly replace: MockInstance<Router['replace']>;
}

/** Opens the deletion's dialog in `wrapper` and types `typed` to confirm. */
const typeToConfirm = async (wrapper: MountedWithSession['wrapper'], typed: string): Promise<void> => {
	await wrapper.get('button[aria-haspopup="dialog"]').trigger('click');
	await wrapper.get('dialog[open] [name="confirmation"]').setValue(typed);
};

/**
 * The deletion on the account settings, signed in, with deleting answered by `answer`: asked for, with `typed` typed to
 * confirm, and confirmed with the button, or with Enter in the field when `byEnter`.
 */
const deleteTyping = async (typed: string, answer: Answer = ACCEPTED, byEnter = false): Promise<Deleting> => {
	const mounted = await mountWithSession({ '/users/me': [answer] }, { path: '/settings/account' }, () =>
		// Attached to the document, so the dialog can open.
		mount(DeleteAccount, { attachTo: document.body }),
	);
	const replace = vi.spyOn(mounted.router, 'replace');
	const { wrapper } = mounted;
	await typeToConfirm(wrapper, typed);
	await (byEnter
		? wrapper.get('dialog[open] form').trigger('submit')
		: wrapper.get('dialog[open] button.confirm').trigger('click'));
	await flushPromises();
	return { ...mounted, replace };
};

describe('deleting the account', () => {
	it('is asked in a dialog, which sends nothing until the words are typed', async () => {
		const { wrapper, sentRequests, session } = await deleteTyping('delete');

		expect(wrapper.get('dialog[open] .dialog-title').text()).toBe('Delete your account?');
		expect(wrapper.get('dialog[open] .field-error').text()).toBe('Type “delete my account” to confirm.');
		expect(sentRequests()).toStrictEqual([]);
		expect(session.signedIn.value).toBe(true);
	});

	it('deletes it, signs out and goes home, the words typed in any case', async () => {
		const { sentRequests, session, replace } = await deleteTyping(' Delete my account ');

		expect(callsOf(sentRequests())).toStrictEqual(['DELETE /users/me']);
		expect(replace).toHaveBeenCalledExactlyOnceWith({ name: RouteName.Home });
		// Signed out once home, the home page being loaded lazily: ending the session here would send them to sign in.
		await vi.waitFor(() => {
			expect(session.signedIn.value).toBe(false);
		});
	});

	it('is confirmed with Enter in the field too', async () => {
		const { sentRequests } = await deleteTyping('delete my account', ACCEPTED, true);
		expect(callsOf(sentRequests())).toStrictEqual(['DELETE /users/me']);
	});

	it('can be kept, closing the dialog without sending anything', async () => {
		const { wrapper, sentRequests } = await deleteTyping('delete');
		await wrapper.get('dialog[open] button.keep').trigger('click');

		expect(wrapper.find('dialog[open]').exists()).toBe(false);
		expect(sentRequests()).toStrictEqual([]);
	});

	it('says it could not be deleted, and stays signed in', async () => {
		const { wrapper, session, replace } = await deleteTyping('delete my account', UNAVAILABLE);

		expect(formProblem(wrapper)).toBe('Your account could not be deleted. Try again in a moment.');
		expect(session.signedIn.value).toBe(true);
		expect(replace).not.toHaveBeenCalled();
	});
});

describe('deleting the account, in the app', () => {
	it('says on the page it lands on that the account is being deleted, until the viewer moves on', async () => {
		const profile: Answer = [HTTP_OK, ownProfile()];
		const { wrapper, router } = await mountWithSession(
			{ '/users/me': [profile, profile, ACCEPTED], '/users/me/preferences': [[HTTP_OK, viewerPreferences()]] },
			{ path: '/settings/account' },
			() => mount(App, { attachTo: document.body }),
		);
		await typeToConfirm(wrapper, 'delete my account');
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
