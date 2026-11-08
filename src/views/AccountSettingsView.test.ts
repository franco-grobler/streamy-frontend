import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { ownProfile, viewerPreferences } from '@/api/testing/fixtures';
import { HTTP_BAD_REQUEST, HTTP_OK, UNAVAILABLE } from '@/api/testing/http';
import type { Answer } from '@/api/testing/stub-fetch';
import { failureHeading, submitForm, tryAgain, valueOf } from '@/components/testing';
import { savingPage } from '@/router/testing';
import { formProblem, signedOutAt, TEST_CREDENTIALS, visitAs } from '@/session/testing';
import AccountSettingsView from '@/views/AccountSettingsView.vue';

const PROFILE = ownProfile({ description: 'Cold water, most mornings.' });
const SAVED: Answer = [HTTP_OK, PROFILE];

const PREFERENCES: Answer = [HTTP_OK, viewerPreferences()];

/**
 * The account settings, with the profile answered by `loaded`, then saving answered by `saving` in turn. The viewer's
 * preferences load each time (the form has its own tests).
 */
const mountAccount = savingPage(
	'/users/me',
	// Deleting the account has its own tests, with a session to sign out of.
	() => mount(AccountSettingsView, { global: { stubs: { DeleteAccount: true } } }),
	{
		'/users/me/preferences': [PREFERENCES, PREFERENCES],
	},
);

const CANNOT_REMOVE = 'A country can be changed but not removed.';

/** Empties the country, saves, and gives what the form says against it. */
const removeCountry = async (wrapper: VueWrapper): Promise<string> => {
	await wrapper.get('[name="country"]').setValue('');
	await submitForm(wrapper);
	return wrapper.get('.field-error').text();
};

describe('account settings', () => {
	it('need signing in', async () => {
		const { router } = await signedOutAt('/settings/account');
		expect(router.currentRoute.value.fullPath).toBe('/sign-in?next=/settings/account');
	});

	it('show the profile, then how the viewer likes to watch', async () => {
		const { wrapper } = await mountAccount([[HTTP_OK, PROFILE]]);
		const headings = wrapper.findAll('h2').map((heading) => heading.text());
		expect(headings).toStrictEqual(['Profile', 'Watching', 'Delete account']);
		expect(wrapper.find('delete-account-stub').exists()).toBe(true);
		expect(valueOf(wrapper, 'language')).toBe('en-GB');
	});

	it('start from the saved profile', async () => {
		const { wrapper } = await mountAccount([[HTTP_OK, PROFILE]]);

		expect(valueOf(wrapper, 'displayName')).toBe('Ada Swims');
		expect(valueOf(wrapper, 'description')).toBe('Cold water, most mornings.');
		expect(valueOf(wrapper, 'country')).toBe('');
		expect(wrapper.get('[name="country"]').attributes('required')).toBeUndefined();
	});

	it('save the profile, trimmed, with the country in capitals', async () => {
		const { wrapper, saves } = await mountAccount([[HTTP_OK, PROFILE]], SAVED);
		await wrapper.get('[name="displayName"]').setValue('  Ada  ');
		await wrapper.get('[name="description"]').setValue('Cold water, every morning.\n\n');
		await wrapper.get('[name="country"]').setValue('gb');
		await submitForm(wrapper);

		await expect(saves()).resolves.toStrictEqual([
			{ displayName: 'Ada', description: 'Cold water, every morning.', country: 'GB' },
		]);
		expect(wrapper.get('[role="status"]').text()).toBe('Saved.');
	});

	it('leave the country out when none is given', async () => {
		const { wrapper, saves } = await mountAccount([[HTTP_OK, { ...PROFILE, description: undefined }]], SAVED);
		await submitForm(wrapper);
		await expect(saves()).resolves.toStrictEqual([{ displayName: 'Ada Swims', description: '' }]);
	});

	it('name the country as its code is typed', async () => {
		const { wrapper } = await mountAccount([[HTTP_OK, { ...PROFILE, country: 'ZA' }]]);
		expect(wrapper.text()).toContain('South Africa');
		await wrapper.get('[name="country"]').setValue('g');
		expect(wrapper.text()).toContain('Two letters, such as GB or ZA.');
	});
});

/** Saves the profile on the page in the app, whose header has a form of its own: the search. */
const saveInApp = async (wrapper: VueWrapper): Promise<void> => {
	await wrapper.get('main form').trigger('submit');
	await flushPromises();
};

describe('account settings, in the app', () => {
	it('rename the account menu as soon as the profile is saved', async () => {
		const renamed: Answer = [HTTP_OK, { ...PROFILE, displayName: 'Ada Daily' }];
		const { wrapper } = await visitAs(true, '/settings/account', {
			'/users/me': [SAVED, SAVED, renamed],
			'/users/me/preferences': [PREFERENCES],
		});
		await wrapper.get('[name="displayName"]').setValue('Ada Daily');
		await saveInApp(wrapper);

		expect(wrapper.get('.account-menu .name').text()).toBe('Ada Daily');
	});

	it('forget the saved profile once its viewer signs out', async () => {
		const renamed: Answer = [HTTP_OK, { ...PROFILE, displayName: 'Ada Daily' }];
		const { wrapper, session } = await visitAs(true, '/settings/account', {
			'/users/me': [SAVED, SAVED, renamed, SAVED],
			'/users/me/preferences': [PREFERENCES],
		});
		await saveInApp(wrapper);
		session.signOut();
		await flushPromises();
		await session.signIn(TEST_CREDENTIALS.username, TEST_CREDENTIALS.password, false);
		await flushPromises();

		expect(wrapper.get('.account-menu .name').text()).toBe('Ada Swims');
	});
});

describe('account settings, before saving', () => {
	it('ask for a display name that is more than spaces', async () => {
		const { wrapper, saves } = await mountAccount([[HTTP_OK, PROFILE]]);
		await wrapper.get('[name="displayName"]').setValue('   ');
		await submitForm(wrapper);

		expect(wrapper.get('.field-error').text()).toBe('Enter a display name.');
		await expect(saves()).resolves.toStrictEqual([]);
	});

	it('say a country can be changed but not removed', async () => {
		const { wrapper, saves } = await mountAccount([[HTTP_OK, { ...PROFILE, country: 'ZA' }]]);
		await expect(removeCountry(wrapper)).resolves.toBe(CANNOT_REMOVE);
		await expect(saves()).resolves.toStrictEqual([]);
	});

	it('hold to that once a first country is saved', async () => {
		const { wrapper, saves } = await mountAccount([[HTTP_OK, PROFILE]], [HTTP_OK, { ...PROFILE, country: 'GB' }]);
		await wrapper.get('[name="country"]').setValue('GB');
		await submitForm(wrapper);

		await expect(removeCountry(wrapper)).resolves.toBe(CANNOT_REMOVE);
		await expect(saves()).resolves.toHaveLength(1);
		expect(wrapper.find('[role="status"]').exists()).toBe(false);
	});
});

describe('account settings, when something fails', () => {
	it('say what the API found wrong, under the fields it names', async () => {
		const refused: Answer = [
			HTTP_BAD_REQUEST,
			{ message: 'Invalid.', fields: { displayName: ['must not impersonate staff'], description: ['too long'] } },
		];
		const { wrapper } = await mountAccount([[HTTP_OK, PROFILE]], refused);
		await submitForm(wrapper);

		expect(wrapper.findAll('.field-error').map((error) => error.text())).toStrictEqual([
			'must not impersonate staff',
			'too long',
		]);
		expect(formProblem(wrapper)).toBe('Some details need changing.');
	});

	it('say the profile could not be saved, and keep what was typed', async () => {
		const { wrapper } = await mountAccount([[HTTP_OK, PROFILE]], UNAVAILABLE);
		await wrapper.get('[name="displayName"]').setValue('Ada Swims Daily');
		await submitForm(wrapper);
		expect(formProblem(wrapper)).toBe('Your profile could not be saved. Try again in a moment.');
		expect(valueOf(wrapper, 'displayName')).toBe('Ada Swims Daily');
	});

	it('say the account could not be loaded, and try again', async () => {
		const { wrapper } = await mountAccount([UNAVAILABLE, [HTTP_OK, PROFILE]]);
		expect(failureHeading(wrapper)).toBe('The account could not be loaded');

		await tryAgain(wrapper);
		expect(valueOf(wrapper, 'displayName')).toBe('Ada Swims');
	});
});
