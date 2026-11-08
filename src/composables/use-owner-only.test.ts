import type { VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { channel, ownProfile } from '@/api/testing/fixtures';
import { HTTP_CREATED, HTTP_FORBIDDEN, HTTP_OK } from '@/api/testing/http';
import { NotYoursError } from '@/lib/not-yours-error';
import { keepPendingUpload } from '@/lib/pending-uploads';
import { putPart } from '@/lib/put-part';
import { RouteName } from '@/router/routes';
import { visitAs } from '@/session/testing';
import {
	BARE_SESSION,
	choose,
	DRAFT,
	FILE,
	mountUpload,
	startUpload,
	UPLOAD_ID,
	UPLOAD_PATH,
	VIDEO_ID,
} from '@/views/studio-upload-testing';

vi.mock(import('@/lib/put-part'));

/**
 * Loads the studio, which is lazy-loaded, ahead of a test that ends on it. Its first load in a run (compiled, and
 * instrumented for coverage) took about 270 ms here and more than a second on a busy CI runner, longer than a test
 * waits for the claim step; loaded first, the test waits only on the trip back to it.
 */
const loadStudio = async (): Promise<void> => {
	await import('@/views/StudioView.vue');
};

/** Where this browser keeps the channel it remembers as the signed-in viewer's. */
const KEY = `streamy.own-channel.${ownProfile().id}`;
const PROFILE = [HTTP_OK, ownProfile()] as const;
/** The API's answer to someone whose channel it isn't. */
const REFUSED = [HTTP_FORBIDDEN, { message: 'Not yours.' }] as const;
/** The profile, as often as the forgetting and the studio ask for it. */
const PROFILES = { '/users/me': [PROFILE, PROFILE] };
/** Back on the studio, asked which channel is theirs, with the wrong one forgotten. */
const BACK_TO_CLAIM = { at: RouteName.Studio, forgotten: true };

/** Remembers someone else's channel as the viewer's, as a mistaken claim would. */
const claimWrongly = (): void => {
	localStorage.clear();
	localStorage.setItem(KEY, channel().id);
};

/** The studio's question: which channel is the viewer's. */
const CLAIM = '#claim-title';

/** Where the viewer is once `selector` shows, and whether this browser has forgotten the channel it remembered. */
const onceShown = async (
	wrapper: VueWrapper,
	selector: string,
): Promise<{ readonly at: unknown; readonly forgotten: boolean }> => {
	await vi.waitFor(() => wrapper.get(selector));
	return { at: wrapper.vm.$route.name, forgotten: localStorage.getItem(KEY) === null };
};

describe("upload page, its draft refused as not the viewer's", () => {
	it('takes the viewer back to the studio, which asks which channel is theirs and says why', async () => {
		await loadStudio();
		claimWrongly();
		const visit = await visitAs(true, '/studio/upload', {
			'/categories': [[HTTP_OK, { items: [] }]],
			'/videos': [REFUSED],
			// The app's account menu reads the profile too.
			'/users/me': [PROFILE, PROFILE, PROFILE],
		});
		await choose(visit.wrapper, 'input[type="file"]', FILE);
		await visit.wrapper.get('.studio-upload form').trigger('submit');

		await expect(onceShown(visit.wrapper, CLAIM)).resolves.toStrictEqual(BACK_TO_CLAIM);
		expect(visit.wrapper.get('.page-notice').text()).toBe(new NotYoursError().message);
	});

	it('still goes back to the studio when the profile cannot be read to forget the channel', async () => {
		await loadStudio();
		claimWrongly();
		const { wrapper } = await mountUpload({ '/videos': [REFUSED] });
		await startUpload(wrapper);

		// The studio cannot read the profile either, and says so.
		await expect(onceShown(wrapper, '[role="alert"] h1')).resolves.toStrictEqual({
			at: RouteName.Studio,
			forgotten: false,
		});
	});
});

describe("upload page, its session refused as not the viewer's", () => {
	it('stops an upload under way, and goes without asking to leave', async () => {
		await loadStudio();
		claimWrongly();
		const mounted = await mountUpload({
			'/videos': [[HTTP_CREATED, { video: DRAFT, upload: BARE_SESSION }]],
			[`${UPLOAD_PATH}/parts`]: [REFUSED],
			...PROFILES,
		});
		await startUpload(mounted.wrapper);

		await expect(onceShown(mounted.wrapper, CLAIM)).resolves.toStrictEqual(BACK_TO_CLAIM);
		expect(putPart).not.toHaveBeenCalled();
	});

	it('takes the viewer back when carrying on an upload this browser started', async () => {
		await loadStudio();
		claimWrongly();
		keepPendingUpload(VIDEO_ID, UPLOAD_ID, FILE);
		const mounted = await mountUpload({ [UPLOAD_PATH]: [REFUSED], ...PROFILES }, VIDEO_ID);
		await choose(mounted.wrapper, 'input[type="file"]', FILE);

		await expect(onceShown(mounted.wrapper, CLAIM)).resolves.toStrictEqual(BACK_TO_CLAIM);
	});
});
