import { z } from 'zod';

import { BaseApi } from '@/api/base-api';
import type { ListNotificationsData } from '@/api/generated';
import { listNotifications } from '@/api/generated/sdk.gen';
import { zListNotificationsResponse } from '@/api/generated/zod.gen';
import type { InboxPage } from '@/api/types';

/** A kind the spec lists, put in for one it doesn't so the rest of the entry is still checked; marked `other` after. */
const STAND_IN = 'new-subscriber';

/** A page as it arrived, as far as putting a stand-in kind into it needs. */
const ARRIVED = z.looseObject({ items: z.array(z.looseObject({})) });

/** The entry whose kind a validation issue's `path` points at, by its index; undefined for any other path. */
const kindAt = (path: readonly PropertyKey[]): number | undefined => {
	const [items, index, field, ...deeper] = path;
	return items === 'items' && field === 'kind' && deeper.length === 0 && typeof index === 'number' ? index : undefined;
};

/** The entries whose kind is all that the validation `issues` found wrong, by index; undefined if they found more. */
const unknownKindsIn = (
	issues: readonly { readonly path: readonly PropertyKey[] }[],
): ReadonlySet<number> | undefined => {
	const indices = new Set<number>();
	for (const { path } of issues) {
		const index = kindAt(path);
		if (index === undefined) {
			return undefined;
		}
		indices.add(index);
	}
	return indices;
};

/** Checks `data` with a stand-in kind at each of `unknownKinds`, then marks those entries `other`. */
const parseWithStandIns = async (data: unknown, unknownKinds: ReadonlySet<number>): Promise<unknown> => {
	// A copy of what arrived, so nothing the caller holds is changed.
	const standIn = structuredClone(ARRIVED.parse(data));
	for (const [index, item] of standIn.items.entries()) {
		if (unknownKinds.has(index)) {
			item['kind'] = STAND_IN;
		}
	}
	const page = await zListNotificationsResponse.parseAsync(standIn);
	for (const [index, item] of page.items.entries()) {
		if (unknownKinds.has(index)) {
			Object.assign(item, { kind: 'other' });
		}
	}
	return page;
};

/**
 * Checks an inbox page as the spec says, but for `kind`. The spec lists the kinds as a closed set, so one kind it
 * doesn't list yet would fail every page holding one (franco-grobler/streamy-backend#10): such an entry is checked as
 * if of a known kind, then marked `other`, so it still shows. Anything else wrong still fails the page.
 */
export const parseInbox = async (data: unknown): Promise<unknown> => {
	const strict = await zListNotificationsResponse.safeParseAsync(data);
	if (strict.success) {
		return strict.data;
	}
	const unknownKinds = unknownKindsIn(strict.error.issues);
	if (unknownKinds === undefined) {
		throw strict.error;
	}
	return parseWithStandIns(data, unknownKinds);
};

/** The signed-in viewer's notification inbox, read so that a kind the spec doesn't list yet can't fail a page. */
export class InboxApi extends BaseApi {
	/**
	 * A page of the inbox, newest first. The client only checks a page with its validator and keeps what arrived, so
	 * parseInbox is the transformer too: it hands back the page with unknown kinds marked.
	 */
	public async list(query: Readonly<NonNullable<ListNotificationsData['query']>> = {}): Promise<InboxPage> {
		return this.send(listNotifications, {
			query: { ...query },
			responseValidator: parseInbox,
			responseTransformer: parseInbox,
		});
	}
}
