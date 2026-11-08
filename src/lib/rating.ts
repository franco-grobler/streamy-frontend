/** How a viewer rates something: a like or a dislike. */
export type Rating = 'like' | 'dislike';

/** The likes and dislikes of a video or a comment, and the viewer's own rating, when they have one. */
export interface Ratings {
	readonly likes: number;
	readonly dislikes: number;
	readonly viewerRating?: Rating;
}

/**
 * `ratings` once the viewer's rating becomes `rating`, or none when it is left out: the counts move from the old rating
 * to the new one. What the API answers then replaces it; this is what is shown in the meantime.
 */
export const withRating = ({ likes, dislikes, viewerRating }: Ratings, rating?: Rating): Ratings => {
	const counts = {
		likes: likes - (viewerRating === 'like' ? 1 : 0) + (rating === 'like' ? 1 : 0),
		dislikes: dislikes - (viewerRating === 'dislike' ? 1 : 0) + (rating === 'dislike' ? 1 : 0),
	};
	return rating === undefined ? counts : { ...counts, viewerRating: rating };
};

/** Just the ratings of something that has them, such as a video's stats: what a rating control shows and changes. */
export const ratingsOf = ({ likes, dislikes, viewerRating }: Ratings): Ratings =>
	viewerRating === undefined ? { likes, dislikes } : { likes, dislikes, viewerRating };
