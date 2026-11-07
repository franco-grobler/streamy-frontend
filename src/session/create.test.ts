import { describe, expect, it, vi } from 'vitest';

import { HTTP_OK } from '@/api/testing/http';
import { createSession } from '@/session/create';

describe(createSession, () => {
	it('starts signed out in a browser that kept no session, and sends requests with the global fetch', async () => {
		const globalFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response(undefined, { status: HTTP_OK }));
		vi.stubGlobal('fetch', globalFetch);
		const session = createSession('https://api.streamy.test');
		await session.ready;
		const response = await session.fetch('https://api.streamy.test/feed/trending');

		expect(session.signedIn.value).toBe(false);
		expect(response.status).toBe(HTTP_OK);
		expect(globalFetch).toHaveBeenCalledOnce();
	});
});
