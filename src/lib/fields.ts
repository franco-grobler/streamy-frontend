/** How a text field's input behaves: what it is called, what it takes, and how browsers should fill it in. */
export interface FieldInput {
	readonly name: string;
	readonly type?: 'text' | 'password';
	readonly autocomplete: string;
	readonly minlength?: number;
	readonly maxlength?: number;
	/** A value typed exactly, such as a username: no capitalising, no spellchecking. */
	readonly plain?: boolean;
}

/** An account's fields, with the API's limits on each (the `register` and `createToken` request bodies). */
export const ACCOUNT_FIELDS = {
	displayName: { name: 'displayName', autocomplete: 'name', maxlength: 100 },
	username: { name: 'username', autocomplete: 'username', maxlength: 150, plain: true },
	currentPassword: { name: 'password', type: 'password', autocomplete: 'current-password', maxlength: 256 },
	newPassword: { name: 'password', type: 'password', autocomplete: 'new-password', minlength: 12, maxlength: 256 },
} as const satisfies Record<string, FieldInput>;
