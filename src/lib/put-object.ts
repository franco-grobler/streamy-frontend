/**
 * Where to send one file, as the API hands it out: a pre-signed PUT straight to object storage, with the headers it
 * must carry, and the key to confirm it by afterwards.
 */
export interface ObjectTarget {
	readonly key: string;
	readonly url: string;
	readonly method: 'PUT';
	readonly headers: Readonly<Record<string, string>>;
}

/** Sends `file` to `target`, rejecting if storage turns it away. */
const putObject = async (target: ObjectTarget, file: Readonly<Blob>): Promise<void> => {
	const response = await fetch(target.url, { method: target.method, headers: target.headers, body: file });
	if (!response.ok) {
		throw new Error(`Storage refused the file, with status ${String(response.status)}.`);
	}
};

/**
 * Sends `file` to the target `ask` gets from the API, and gives the key it went to, to confirm it by: how a thumbnail,
 * a caption track, an avatar or a banner goes up.
 */
export const uploadObject = async (ask: () => Promise<ObjectTarget>, file: Readonly<Blob>): Promise<string> => {
	const target = await ask();
	await putObject(target, file);
	return target.key;
};
