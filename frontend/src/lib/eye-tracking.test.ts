import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EyeTrackingEngine } from './eye-tracking';

const mocks = vi.hoisted(() => ({
  initialize: vi.fn(), dispose: vi.fn(), constructors: vi.fn(), stop: vi.fn(), media: vi.fn(),
}));
vi.mock('@realeye-io/webcam-eyetracker-light-open', () => ({
  WebcamETLight: class {
    constructor(config: unknown) { mocks.constructors(config); }
    initialize = mocks.initialize;
    dispose = mocks.dispose;
    isReady = () => true;
    getState = () => 'ready';
  },
}));

const stream = () => ({ getTracks: () => [{ stop: mocks.stop }] }) as unknown as MediaStream;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.initialize.mockResolvedValue(undefined);
  mocks.media.mockResolvedValue(stream());
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: mocks.media } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
});

describe('camera resource lifecycle', () => {
  it('falls back from GPU to CPU and releases all media/model resources', async () => {
    mocks.initialize.mockRejectedValueOnce(new Error('GPU unavailable')).mockResolvedValueOnce(undefined);
    const engine = new EyeTrackingEngine();
    await engine.initialize(new AbortController().signal);
    expect(engine.delegate).toBe('CPU');
    expect(mocks.constructors.mock.calls.map(([config]) => config.delegate)).toEqual(['GPU', 'CPU']);
    expect(mocks.media).toHaveBeenCalledWith(expect.objectContaining({ audio: false }));
    engine.dispose();
    engine.dispose();
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(mocks.dispose).toHaveBeenCalledTimes(2);
  });
  it('stops a late camera grant after cancellation', async () => {
    let grant!: (value: MediaStream) => void;
    mocks.media.mockImplementationOnce(() => new Promise<MediaStream>((resolve) => { grant = resolve; }));
    const controller = new AbortController();
    const engine = new EyeTrackingEngine();
    const promise = engine.initialize(controller.signal);
    const rejected = expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    grant(stream());
    await rejected;
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(mocks.initialize).not.toHaveBeenCalled();
  });
  it('disposes a model which finishes loading after cancellation', async () => {
    let loaded!: () => void;
    mocks.initialize.mockImplementationOnce(() => new Promise<void>((resolve) => { loaded = resolve; }));
    const controller = new AbortController();
    const engine = new EyeTrackingEngine();
    const promise = engine.initialize(controller.signal);
    const rejected = expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(mocks.initialize).toHaveBeenCalled());
    controller.abort();
    loaded();
    await rejected;
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(mocks.constructors).toHaveBeenCalledTimes(1);
    expect(mocks.dispose).toHaveBeenCalled();
  });
  it('releases the camera when both model delegates fail', async () => {
    mocks.initialize.mockRejectedValue(new Error('CDN unavailable'));
    const engine = new EyeTrackingEngine();
    await expect(engine.initialize(new AbortController().signal)).rejects.toThrow('CDN unavailable');
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(engine.stream).toBeNull();
  });
});
