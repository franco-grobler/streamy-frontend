import { type Ref, shallowRef, watch } from 'vue';

import { useOptimisticChange } from '@/composables/use-optimistic-change';
import { type Rating, type Ratings, withRating } from '@/lib/rating';

export interface RatingControl {
	readonly ratings: Readonly<Ref<Ratings>>;
	/** Whether the last rating could not be saved, and was put back. */
	readonly failed: Readonly<Ref<boolean>>;
	/** Rates `choice`, or takes it back when it is already the viewer's rating. */
	readonly rate: (choice: Rating) => Promise<void>;
}

/**
 * The viewer's rating of something, such as a video or a comment. `current` reads its ratings as given, and `save`
 * saves a rating (or none), resolving to the ratings as the API counted them. A rating shows at once, and is put back
 * if it cannot be saved.
 */
export const useRating = (current: () => Ratings, save: (rating?: Rating) => Promise<Ratings>): RatingControl => {
	const { failed, change } = useOptimisticChange();
	const ratings = shallowRef(current());
	watch(current, (next) => {
		ratings.value = next;
	});
	const rate = async (choice: Rating): Promise<void> => {
		const rating = ratings.value.viewerRating === choice ? undefined : choice;
		await change(
			(): (() => void) => {
				const before = ratings.value;
				ratings.value = withRating(before, rating);
				return () => {
					ratings.value = before;
				};
			},
			async () => {
				ratings.value = await save(rating);
			},
		);
	};
	return { ratings, failed, rate };
};
