import { describe, expect, it } from 'vitest';

import { runComposable } from '@/composables/testing';
import { useVideoUpload } from '@/composables/use-video-upload';

describe(useVideoUpload, () => {
	it('has nothing to retry or stop before an upload starts', async () => {
		const { result: upload, sentRequests } = await runComposable({}, useVideoUpload);
		await upload?.retry();
		await upload?.cancel();

		expect(upload?.status.value).toBe('cancelled');
		expect(sentRequests()).toHaveLength(0);
	});
});
