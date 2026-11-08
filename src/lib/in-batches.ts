/**
 * `map` over `items` a batch of `size` at a time: each batch in parallel, the next once it has settled, so a long list
 * does not send all its requests in one burst. The results keep the items' order.
 */
export const inBatches = async <TItem, TResult>(
	items: readonly TItem[],
	size: number,
	map: (item: TItem) => Promise<TResult>,
): Promise<readonly TResult[]> => {
	if (items.length === 0) {
		return [];
	}
	const batch = await Promise.all(items.slice(0, size).map(async (item) => map(item)));
	return [...batch, ...(await inBatches(items.slice(size), size, map))];
};
