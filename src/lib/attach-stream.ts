/** HLS's media type: a browser that plays HLS itself (Safari, iOS) says it can play it. */
const HLS_TYPE = 'application/vnd.apple.mpegurl';

/** A stream to play, and where from. */
export interface Stream {
	/** The HLS master manifest. */
	readonly url: string;
	/** Where to start, in seconds. */
	readonly startAt: number;
	/** Called if hls.js gives up on the stream. */
	readonly onFatal: () => void;
}

/** Stops a stream and lets go of what it held. */
export type Detach = () => void;

const attachNatively = (video: HTMLVideoElement, { url, startAt }: Stream): Detach => {
	video.addEventListener(
		'loadedmetadata',
		() => {
			video.currentTime = startAt;
		},
		{ once: true },
	);
	video.src = url;
	return () => {
		// Removing the source and loading nothing is how a media element lets go of a stream.
		video.removeAttribute('src');
		video.load();
	};
};

/** Plays through hls.js, fetched only when a browser needs it: those that play HLS themselves never download it. */
const attachWithHlsJs = async (
	video: HTMLVideoElement,
	{ url, startAt, onFatal }: Stream,
): Promise<Detach | undefined> => {
	const { default: HlsJs, Events } = await import('hls.js');
	if (!HlsJs.isSupported()) {
		return undefined;
	}
	const hls = new HlsJs({ startPosition: startAt });
	hls.on(Events.ERROR, (_event, { fatal }: { readonly fatal: boolean }) => {
		if (fatal) {
			onFatal();
		}
	});
	hls.loadSource(url);
	hls.attachMedia(video);
	return () => {
		hls.destroy();
	};
};

/**
 * Plays `stream` in `video`: given straight to a browser that plays HLS itself, through hls.js in any other.
 *
 * Resolves to how to detach the stream, or to `undefined` when the browser cannot play HLS at all.
 */
export const attachStream = async (video: HTMLVideoElement, stream: Stream): Promise<Detach | undefined> =>
	video.canPlayType(HLS_TYPE) === '' ? attachWithHlsJs(video, stream) : attachNatively(video, stream);
