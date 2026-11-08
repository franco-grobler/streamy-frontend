import { z } from 'zod';

/** A response schema, as far as checking a response needs it. */
interface ResponseSchema {
	readonly safeParseAsync: (data: unknown) => Promise<z.ZodSafeParseResult<unknown>>;
	readonly parseAsync: (data: unknown) => Promise<unknown>;
}

/** A list response whose items have a field the spec lists as a closed set the backend may add to. */
export interface OpenEnum {
	/** The response's schema, as the client generates it. */
	readonly schema: ResponseSchema;
	/** The items' field whose values the spec lists. */
	readonly field: string;
	/** A value the spec lists, put in for one it doesn't so the rest of the item is still checked. */
	readonly standIn: string;
	/** What an item of a value the spec doesn't list carries once checked; the value that arrived, if not given. */
	readonly keepAs?: string;
}

/** A response as it arrived, as far as putting a stand-in value into it needs. */
const ARRIVED = z.looseObject({ items: z.array(z.looseObject({})) });

/** The items whose `field` is all that the validation `issues` found wrong, by index; undefined if they found more. */
const unknownValuesIn = (
	issues: readonly { readonly path: readonly PropertyKey[] }[],
	field: string,
): ReadonlySet<number> | undefined => {
	const indices = new Set<number>();
	for (const { path } of issues) {
		const [items, index, at, ...deeper] = path;
		if (items !== 'items' || at !== field || deeper.length > 0 || typeof index !== 'number') {
			return undefined;
		}
		indices.add(index);
	}
	return indices;
};

/**
 * A copy of `data` (so nothing the caller holds is changed) with `standIn` as the `field` of each item at `unknown`,
 * and the values those items arrived with, by index.
 */
const withStandIns = (
	data: unknown,
	{ field, standIn }: OpenEnum,
	unknown: ReadonlySet<number>,
): { readonly standIns: unknown; readonly arrived: ReadonlyMap<number, unknown> } => {
	const standIns = structuredClone(ARRIVED.parse(data));
	const arrived = new Map<number, unknown>();
	for (const [index, item] of standIns.items.entries()) {
		if (unknown.has(index)) {
			arrived.set(index, item[field]);
			item[field] = standIn;
		}
	}
	return { standIns, arrived };
};

/** Checks `data` with the stand-in at each of `unknown`, then gives those items back what they carry instead. */
const parseWithStandIns = async (open: OpenEnum, data: unknown, unknown: ReadonlySet<number>): Promise<unknown> => {
	const { schema, field, keepAs } = open;
	const { standIns, arrived } = withStandIns(data, open, unknown);
	const checked = ARRIVED.parse(await schema.parseAsync(standIns));
	const items = checked.items.map((item: Readonly<Record<string, unknown>>, index: number) =>
		unknown.has(index) ? { ...item, [field]: keepAs ?? arrived.get(index) } : item,
	);
	return { ...checked, items };
};

/**
 * A response validator, and transformer, that checks a list response as the spec says, but for one field the spec lists
 * as a closed set (franco-grobler/streamy-backend#10). A value it doesn't list yet would fail the whole response, so
 * such an item is checked as if it had a value the spec lists, then given back the value it arrived with, or `keepAs`.
 * Anything else wrong still fails the response.
 */
export const openEnumParser =
	(open: OpenEnum) =>
	async (data: unknown): Promise<unknown> => {
		const strict = await open.schema.safeParseAsync(data);
		if (strict.success) {
			return strict.data;
		}
		const unknown = unknownValuesIn(strict.error.issues, open.field);
		if (unknown === undefined) {
			throw strict.error;
		}
		return parseWithStandIns(open, data, unknown);
	};
