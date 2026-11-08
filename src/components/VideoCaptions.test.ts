import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import {
	HTTP_BAD_REQUEST,
	HTTP_CONFLICT,
	HTTP_CREATED,
	HTTP_FORBIDDEN,
	HTTP_NO_CONTENT,
	HTTP_NOT_FOUND,
	HTTP_OK,
	listing,
	UNAVAILABLE,
} from '@/api/testing/http';
import type { Answer, Routes } from '@/api/testing/stub-fetch';
import {
	choose,
	chooseAndSend,
	pressButton,
	sectionMount,
	storageTarget,
	submitForm,
	tryAgain,
} from '@/components/testing';
import VideoCaptions from '@/components/VideoCaptions.vue';
import { RouteName } from '@/router/routes';
import { formProblem, mountWithSession } from '@/session/testing';

const VIDEO_ID = '7a8b9c0d-1e2f-4a3b-8c4d-000000000001';
const CAPTIONS_PATH = `/videos/${VIDEO_ID}/captions`;
const UPLOADS_PATH = `${CAPTIONS_PATH}/uploads`;
const ENGLISH_PATH = `${CAPTIONS_PATH}/en`;
const VTT = new File(['WEBVTT'], 'track.vtt', { type: 'text/vtt' });

const track = (language: string, more: Readonly<Record<string, unknown>> = {}): object => ({
	language,
	automatic: false,
	...more,
});
const ENGLISH = listing(track('en', { label: 'English', automatic: true }));
const target = (language: string): Answer => storageTarget(`captions/${language}.vtt`);

/** Fills in a new track in `language`, named `label`, chooses `file` for it, and adds it. */
const addTrack = async (
	wrapper: VueWrapper,
	{
		language = 'pt-BR',
		label = '',
		file = VTT,
	}: Readonly<{ language?: string; label?: string; file?: Readonly<File> }> = {},
): Promise<void> => {
	await wrapper.get('input[name="language"]').setValue(language);
	await wrapper.get('input[name="label"]').setValue(label);
	await chooseAndSend(wrapper, 'input[name="track"]', file);
};

/** What can go wrong sending a track's file, adding it or replacing one: the case, what is sent, and what is said. */
const SEND_FAILURES = [
	[
		'a file that is not WebVTT',
		{ file: new File(['x'], 'track.srt'), routes: {} },
		'A caption track is a WebVTT file (.vtt) of at most 1 MB.',
	],
	[
		'a failure',
		{ file: VTT, routes: { [UPLOADS_PATH]: [UNAVAILABLE] } },
		'The track could not be saved. Try again in a moment.',
	],
] as const;

/** Presses the track's Remove, and confirms it in the dialog that asks. */
const removeTrack = async (wrapper: VueWrapper): Promise<void> => {
	await pressButton(wrapper, 'Remove', 'li');
	await pressButton(wrapper, 'Remove track', 'dialog');
};

const mountCaptions = (): VueWrapper => mount(VideoCaptions, { props: { videoId: VIDEO_ID } });

/** The captions section. A new track is created at the path its tracks are listed at, so its lists answer that too. */
const mountSection = sectionMount(CAPTIONS_PATH, mountCaptions);

const tracksShown = (wrapper: VueWrapper): readonly string[] =>
	wrapper.findAll('li').map((row) => `${row.get('.name').text()} (${row.get('.secondary').text()})`);

/** Whether the file field `selector` holds a file still, as one not yet rendered anew does. */
const holdsFile = (wrapper: VueWrapper, selector: string): boolean =>
	(wrapper.get<HTMLInputElement>(selector).element.files?.length ?? 0) > 0;

describe('video captions', () => {
	it('lists the tracks, by name or language', async () => {
		const { wrapper } = await mountSection([listing(track('en', { label: 'English', automatic: true }), track('fr'))]);

		expect(tracksShown(wrapper)).toStrictEqual(['English (en, made automatically)', 'fr (fr)']);
	});

	it('loads them again after a failure', async () => {
		const { wrapper } = await mountSection([UNAVAILABLE, ENGLISH]);
		expect(wrapper.get('[role="alert"]').text()).toContain('The caption tracks could not be loaded.');
		await tryAgain(wrapper);

		expect(tracksShown(wrapper)).toStrictEqual(['English (en, made automatically)']);
	});

	it('names each control for its track, so a list of them read out says which one each changes', async () => {
		const { wrapper } = await mountSection([listing(track('en', { label: 'English (SDH)' }))]);

		expect([
			wrapper.get('li input').attributes('aria-label'),
			wrapper.get('li button').attributes('aria-label'),
		]).toStrictEqual(['Replace with another file for the English (SDH) track', 'Remove the English (SDH) track']);
	});

	it.each([
		[
			'adding a track',
			{ [UPLOADS_PATH]: [[HTTP_FORBIDDEN, {}]] },
			async (wrapper: VueWrapper): Promise<void> => addTrack(wrapper),
		],
		[
			'replacing one',
			{ [UPLOADS_PATH]: [[HTTP_FORBIDDEN, {}]] },
			async (wrapper: VueWrapper): Promise<void> => choose(wrapper, 'li input[type="file"]', VTT),
		],
		['removing one', { [ENGLISH_PATH]: [[HTTP_FORBIDDEN, {}]] }, removeTrack],
	] as const)(
		'takes the viewer back to the studio, to say which channel is theirs, on %s refused',
		async (_case, refused, act) => {
			const routes: Routes = { [CAPTIONS_PATH]: [ENGLISH], ...refused };
			const { wrapper, router } = await mountWithSession(routes, { path: '/' }, mountCaptions);
			const replace = vi.spyOn(router, 'replace');
			await act(wrapper);

			expect(replace.mock.lastCall).toStrictEqual([{ name: RouteName.Studio }]);
		},
	);
});

describe('video captions, adding a track', () => {
	it.each([
		['with a name', 'Português', { language: 'pt-BR', objectKey: 'captions/pt-BR.vtt', label: 'Português' }],
		['without one', ' ', { language: 'pt-BR', objectKey: 'captions/pt-BR.vtt' }],
	] as const)('sends the file to storage, then adds the track %s', async (_case, label, added) => {
		const { wrapper, sentBodies } = await mountSection(
			[listing(), [HTTP_CREATED, track('pt-BR')], listing(track('pt-BR'))],
			{ [UPLOADS_PATH]: [target('pt-BR')] },
		);
		await addTrack(wrapper, { label });

		await expect(sentBodies()).resolves.toStrictEqual([
			{ language: 'pt-BR', contentType: 'text/vtt', sizeBytes: VTT.size },
			added,
		]);
		expect(tracksShown(wrapper)).toStrictEqual(['pt-BR (pt-BR)']);
		// The form no longer holds the file it added.
		expect(holdsFile(wrapper, 'input[name="track"]')).toBe(false);
	});

	it.each([
		...SEND_FAILURES,
		[
			'a language that has one',
			{ file: VTT, routes: { [UPLOADS_PATH]: [[HTTP_CONFLICT, { message: 'Exists.' }]] } },
			'There is already a track in that language. Replace it instead.',
		],
	] as const)('says why it cannot add %s', async (_case, { file, routes }, problem) => {
		const { wrapper } = await mountSection([listing()], routes);
		await addTrack(wrapper, { file });

		expect(formProblem(wrapper)).toBe(problem);
	});
});

describe('video captions, adding a track with something wrong in a field', () => {
	it('says what the API found wrong against the field', async () => {
		const refused: Answer = [
			HTTP_BAD_REQUEST,
			{ message: 'Invalid.', fields: { language: ['is not a language tag'] } },
		];
		const { wrapper } = await mountSection([listing()], { [UPLOADS_PATH]: [refused] });
		await addTrack(wrapper);

		expect([formProblem(wrapper), wrapper.get('.field-error').text()]).toStrictEqual([
			'Some details need changing.',
			'is not a language tag',
		]);
	});

	it.each([
		['a language tag too short to be one', { language: 'p' }, 'Enter its language tag, such as en or pt-BR.'],
		['a name over 100 characters', { label: 'x'.repeat(101) }, 'Keep the name to 100 characters.'],
	] as const)('says so against the field before sending %s', async (_case, typed, needed) => {
		const { wrapper, sentRequests } = await mountSection([listing()]);
		await addTrack(wrapper, typed);

		expect(wrapper.get('.field-error').text()).toBe(needed);
		expect(sentRequests()).toHaveLength(1);
	});

	it('sends nothing until a file is chosen', async () => {
		const { wrapper, sentRequests } = await mountSection([listing(track('fr'))]);
		await choose(wrapper, 'li input[type="file"]');
		await submitForm(wrapper, { language: 'fr' });

		expect(sentRequests()).toHaveLength(1);
	});
});

describe('video captions, changing a track', () => {
	it.each([
		['keeping its name', track('en', { label: 'English' }), { objectKey: 'captions/en.vtt', label: 'English' }],
		['with no name to keep', track('en'), { objectKey: 'captions/en.vtt' }],
	] as const)('replaces its file, %s', async (_case, shown, replaced) => {
		const { wrapper, sentBodies } = await mountSection([listing(shown), listing(shown)], {
			[UPLOADS_PATH]: [target('en')],
			[ENGLISH_PATH]: [[HTTP_OK, shown]],
		});
		await choose(wrapper, 'li input[type="file"]', VTT);

		await expect(sentBodies()).resolves.toStrictEqual([
			{ language: 'en', contentType: 'text/vtt', sizeBytes: VTT.size },
			replaced,
		]);
	});

	it.each(SEND_FAILURES)(
		'says why it cannot replace it, on %s, ready to choose a file again',
		async (_case, { file, routes }, problem) => {
			const { wrapper } = await mountSection([ENGLISH], routes);
			await choose(wrapper, 'li input[type="file"]', file);

			expect(wrapper.get('li [role="alert"]').text()).toBe(problem);
			// Rendered anew, so choosing the same file again sends it again.
			expect(holdsFile(wrapper, 'li input[type="file"]')).toBe(false);
		},
	);
});

describe('video captions, removing a track', () => {
	it('asks first, and removes it once the viewer says so', async () => {
		const { wrapper, sentRequests } = await mountSection([ENGLISH, listing()], { [ENGLISH_PATH]: [[HTTP_NO_CONTENT]] });
		await pressButton(wrapper, 'Remove', 'li');
		expect(sentRequests()).toHaveLength(1);
		await pressButton(wrapper, 'Remove track', 'dialog');

		expect(wrapper.text()).toContain('No caption tracks yet.');
	});

	it('keeps it when the viewer says to keep it', async () => {
		const { wrapper, sentRequests } = await mountSection([ENGLISH]);
		await pressButton(wrapper, 'Remove', 'li');
		await pressButton(wrapper, 'Keep it', 'dialog');

		expect(tracksShown(wrapper)).toStrictEqual(['English (en, made automatically)']);
		expect(sentRequests()).toHaveLength(1);
	});

	it('counts a track already removed (in another tab, say) as removed', async () => {
		const { wrapper } = await mountSection([ENGLISH, listing()], {
			[ENGLISH_PATH]: [[HTTP_NOT_FOUND, { message: 'Not found.' }]],
		});
		await removeTrack(wrapper);

		expect(wrapper.text()).toContain('No caption tracks yet.');
	});

	it('says when it could not be removed', async () => {
		const { wrapper } = await mountSection([ENGLISH], { [ENGLISH_PATH]: [UNAVAILABLE] });
		await removeTrack(wrapper);

		expect(wrapper.get('dialog [role="alert"]').text()).toBe('The track could not be removed. Try again in a moment.');
	});
});
