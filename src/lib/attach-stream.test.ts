import HlsJs, { ErrorDetails, ErrorTypes, Events } from 'hls.js';
import { describe, expect, it, type MockInstance, vi } from 'vitest';

import { attachStream, type Detach, type Stream } from '@/lib/attach-stream';

const MANIFEST = 'https://cdn.streamy.test/hls/night-swim/master.m3u8';
const START_AT = 300;

/** The stream under test, starting five minutes in. */
const stream = (onFatal: () => void = vi.fn<() => void>()): Stream => ({ url: MANIFEST, startAt: START_AT, onFatal });

interface HlsJsStub {
	readonly loadSource: MockInstance<HlsJs['loadSource']>;
	readonly attachMedia: MockInstance<HlsJs['attachMedia']>;
	readonly destroy: MockInstance<HlsJs['destroy']>;
	/** The hls.js instances made so far. */
	readonly instances: readonly HlsJs[];
	/** Sends an error through hls.js's own events, as the instance playing the stream would hear it. */
	readonly raise: (fatal: boolean) => void;
}

/** The real hls.js, with what needs Media Source Extensions or a network stubbed: happy-dom has neither. */
const stubHlsJs = (supported = true): HlsJsStub => {
	vi.spyOn(HlsJs, 'isSupported').mockReturnValue(supported);
	const instances: HlsJs[] = [];
	const attachMedia = vi.spyOn(HlsJs.prototype, 'attachMedia').mockImplementation(function capture(this: unknown) {
		if (this instanceof HlsJs) {
			instances.push(this);
		}
	});
	return {
		loadSource: vi.spyOn(HlsJs.prototype, 'loadSource').mockReturnValue(),
		attachMedia,
		instances,
		destroy: vi.spyOn(HlsJs.prototype, 'destroy'),
		raise: (fatal) => {
			for (const instance of instances) {
				instance.trigger(Events.ERROR, {
					type: ErrorTypes.NETWORK_ERROR,
					details: ErrorDetails.MANIFEST_LOAD_ERROR,
					fatal,
					error: new Error('The manifest could not be loaded.'),
				});
			}
		},
	};
};

/** Attaches the stream under test to a new video element. */
const attachToVideo = async (
	onFatal: () => void = vi.fn<() => void>(),
): Promise<{ video: HTMLVideoElement; detach: Detach | undefined }> => {
	const video = document.createElement('video');
	return { video, detach: await attachStream(video, stream(onFatal)) };
};

describe('attachStream in a browser that plays HLS itself', () => {
	it('gives the stream straight to a browser that plays HLS itself, and takes it back on detach', async () => {
		vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
		const { loadSource } = stubHlsJs();
		const { video, detach } = await attachToVideo();

		expect(video.src).toBe(MANIFEST);
		expect(loadSource).not.toHaveBeenCalled();
		detach?.();
		expect(video.hasAttribute('src')).toBe(false);
	});

	it('starts a stream the browser plays itself where asked, once it knows the length', async () => {
		vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
		const { video } = await attachToVideo();
		video.dispatchEvent(new Event('loadedmetadata'));
		expect(video.currentTime).toBe(START_AT);
	});
});

describe('attachStream through hls.js', () => {
	it('plays through hls.js in any other browser, and destroys it on detach', async () => {
		const { loadSource, attachMedia, destroy } = stubHlsJs();
		const { video, detach } = await attachToVideo();

		expect(loadSource).toHaveBeenCalledWith(MANIFEST);
		expect(attachMedia).toHaveBeenCalledWith(video);
		detach?.();
		expect(destroy).toHaveBeenCalledOnce();
	});

	it('starts hls.js where asked', async () => {
		const { instances } = stubHlsJs();
		await attachToVideo();
		expect(instances).toMatchObject([{ config: { startPosition: START_AT } }]);
	});

	it('resolves to nothing when the browser cannot play HLS at all', async () => {
		const { loadSource } = stubHlsJs(false);
		const { detach } = await attachToVideo();
		expect(detach).toBeUndefined();
		expect(loadSource).not.toHaveBeenCalled();
	});

	it('reports an error hls.js gives up on, and not one it recovers from', async () => {
		const { raise } = stubHlsJs();
		const onFatal = vi.fn<() => void>();
		await attachToVideo(onFatal);

		raise(false);
		expect(onFatal).not.toHaveBeenCalled();
		raise(true);
		expect(onFatal).toHaveBeenCalledOnce();
	});
});
