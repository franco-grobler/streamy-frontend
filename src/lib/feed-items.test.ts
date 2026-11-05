import { describe, expect, it } from 'vitest';

import { feedItem } from '@/api/testing/fixtures';
import { keyedByVideo } from '@/lib/feed-items';

describe(keyedByVideo, () => {
	it('keys each feed item by its video, keeping all it says', () => {
		expect(keyedByVideo([feedItem()])).toStrictEqual([{ id: feedItem().videoId, ...feedItem() }]);
	});
});
