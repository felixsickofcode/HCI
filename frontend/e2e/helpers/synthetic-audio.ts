/** Feed real audio frames to Chromium's encoder without an OS audio device. */
export function installSyntheticMicrophone() {
  type Frame = { close: () => void };
  const browser = window as unknown as {
    MediaStreamTrackGenerator: new (options: { kind: string }) => MediaStreamTrack & { writable: WritableStream<Frame> };
    AudioData: new (options: { format: string; sampleRate: number; numberOfFrames: number;
      numberOfChannels: number; timestamp: number; data: Float32Array }) => Frame;
    __wordTestAmplitude?: number;
  };
  const streams: MediaStream[] = [];
  const frames: number[] = [];
  Object.defineProperty(window, '__wordTestStreams', { value: streams });
  Object.defineProperty(window, '__wordTestFrames', { value: frames });
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
    configurable: true,
    value: async () => {
      const track = new browser.MediaStreamTrackGenerator({ kind: 'audio' });
      const stream = new MediaStream([track]);
      const writer = track.writable.getWriter();
      const streamIndex = streams.length;
      frames.push(0);
      const feed = async () => {
        let index = 0;
        try {
          while (track.readyState === 'live') {
            const samples = new Float32Array(960);
            const amplitude = browser.__wordTestAmplitude ?? 0.1;
            for (let sample = 0; sample < samples.length; sample += 1) {
              samples[sample] = Math.sin((index * 960 + sample) * 2 * Math.PI * 440 / 48000) * amplitude;
            }
            const frame = new browser.AudioData({ format: 'f32', sampleRate: 48000, numberOfFrames: 960,
              numberOfChannels: 1, timestamp: index * 20_000, data: samples });
            try { await writer.write(frame); } finally { frame.close(); }
            index += 1;
            frames[streamIndex] = index;
            await new Promise(resolve => setTimeout(resolve, 20));
          }
        } catch { /* Stopping the microphone closes its writable stream. */ }
        finally { writer.releaseLock(); }
      };
      void feed();
      streams.push(stream);
      return stream;
    },
  });
}
