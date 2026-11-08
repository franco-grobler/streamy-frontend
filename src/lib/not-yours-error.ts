/**
 * Something the API refused as not the viewer's to do: an upload, or a change to a video. The channel this browser
 * remembers as theirs belongs to someone else, or they have none (the API cannot say whose a channel is, so the studio
 * may have been told the wrong one).
 */
export class NotYoursError extends Error {
	public constructor() {
		super('Streamy refused that: this browser had the wrong channel down as yours, and has forgotten it.');
		this.name = 'NotYoursError';
	}
}
