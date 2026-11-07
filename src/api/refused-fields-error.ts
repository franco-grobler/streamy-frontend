/**
 * A request the API would refuse outright (a blank name, say), found before asking it, with what each field at fault
 * needs: fieldErrors reads it like the API's own answer.
 */
export class RefusedFieldsError extends Error {
	/** What each field at fault needs, by name. */
	public readonly fields: Readonly<Record<string, readonly string[]>>;

	public constructor(fields: Readonly<Record<string, readonly string[]>>) {
		super(`The API would refuse these fields: ${Object.keys(fields).join(', ')}.`);
		this.name = 'RefusedFieldsError';
		this.fields = fields;
	}
}
