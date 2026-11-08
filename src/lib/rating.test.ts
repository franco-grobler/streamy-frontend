import { describe, expect, it } from 'vitest';

import { ratingsOf, withRating } from '@/lib/rating';

const UNRATED = { likes: 10, dislikes: 2 };
const STATS = { videoId: '6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6', views: 12_400, ...UNRATED };

describe(withRating, () => {
	it('counts a first like or dislike', () => {
		expect(withRating(UNRATED, 'like')).toStrictEqual({ likes: 11, dislikes: 2, viewerRating: 'like' });
		expect(withRating(UNRATED, 'dislike')).toStrictEqual({ likes: 10, dislikes: 3, viewerRating: 'dislike' });
	});

	it('moves a rating from one to the other', () => {
		expect(withRating({ ...UNRATED, viewerRating: 'like' }, 'dislike')).toStrictEqual({
			likes: 9,
			dislikes: 3,
			viewerRating: 'dislike',
		});
	});

	it('moves a dislike to a like', () => {
		expect(withRating({ likes: 10, dislikes: 3, viewerRating: 'dislike' }, 'like')).toStrictEqual({
			likes: 11,
			dislikes: 2,
			viewerRating: 'like',
		});
	});

	it('takes a rating back', () => {
		expect(withRating({ likes: 11, dislikes: 2, viewerRating: 'like' })).toStrictEqual(UNRATED);
	});
});

describe(ratingsOf, () => {
	it("keeps only the counts and the viewer's rating", () => {
		expect(ratingsOf(STATS)).toStrictEqual(UNRATED);
		expect(ratingsOf({ ...UNRATED, viewerRating: 'dislike' })).toStrictEqual({ ...UNRATED, viewerRating: 'dislike' });
	});
});
