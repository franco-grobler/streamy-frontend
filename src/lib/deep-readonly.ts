/**
 * `TValue` read-only all the way down: how a function takes API data it only reads, since the generated types are
 * mutable and prefer-readonly-parameter-types asks every parameter to be read-only.
 */
export type DeepReadonly<TValue> = TValue extends (...args: readonly never[]) => unknown
	? TValue
	: TValue extends readonly (infer TItem)[]
		? readonly DeepReadonly<TItem>[]
		: TValue extends object
			? { readonly [TKey in keyof TValue]: DeepReadonly<TValue[TKey]> }
			: TValue;
