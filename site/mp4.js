(() => {
  "use strict";

  const fps = 30;
  const delay = () => new Promise((resolve) => setTimeout(resolve, 0));
  const unavailable =
    "H.264 MP4 export is unavailable here. Try an updated Chrome, Edge or Safari, or choose Automatic for WebM.";

  async function findConfig(width, height) {
    if (!window.VideoEncoder || !window.VideoFrame || !window.Mp4Muxer)
      return null;
    const bitrate = Math.min(4000000, Math.max(1100000, width * height * 5));
    for (const codec of ["avc1.420028", "avc1.4d0028"]) {
      const config = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        latencyMode: "realtime",
        avc: { format: "avc" },
      };
      try {
        if ((await VideoEncoder.isConfigSupported(config)).supported)
          return config;
      } catch (_) {
        // Browsers can reject H.264 configurations individually.
      }
    }
    return null;
  }

  // Convert canvas RGB to limited-range BT.709 with 2x2 chroma subsampling.
  function writeI420(rgba, width, height, pixels) {
    const lumaSize = width * height;
    let u = lumaSize;
    let v = lumaSize + lumaSize / 4;
    for (let row = 0; row < height; row += 2) {
      for (let column = 0; column < width; column += 2) {
        const top = row * width + column;
        const bottom = top + width;
        let red = 0;
        let green = 0;
        let blue = 0;
        for (let start = top; start <= bottom; start += width) {
          for (let index = start; index < start + 2; index++) {
            const offset = index * 4;
            const r = rgba[offset];
            const g = rgba[offset + 1];
            const b = rgba[offset + 2];
            pixels[index] = 16 + ((47 * r + 157 * g + 16 * b + 128) >> 8);
            red += r;
            green += g;
            blue += b;
          }
        }
        pixels[u++] = 128 + ((-26 * red - 87 * green + 112 * blue + 512) >> 10);
        pixels[v++] = 128 + ((112 * red - 102 * green - 10 * blue + 512) >> 10);
      }
    }
  }

  async function render({ canvas, seconds, draw, check, config, pcm }) {
    if (!config) throw Error(unavailable);
    const target = new Mp4Muxer.ArrayBufferTarget();
    const muxer = new Mp4Muxer.Muxer({
      target,
      video: {
        codec: "avc",
        width: canvas.width,
        height: canvas.height,
        frameRate: fps,
      },
      audio: pcm
        ? { codec: "aac", numberOfChannels: 1, sampleRate: 48000 }
        : undefined,
      firstTimestampBehavior: "offset",
      fastStart: "in-memory",
    });
    let failure;
    let encodedFrames = 0;
    const encoder = new VideoEncoder({
      output(chunk, metadata) {
        if (failure) return;
        try {
          muxer.addVideoChunk(chunk, metadata);
          encodedFrames++;
        } catch (error) {
          failure = error;
        }
      },
      error(error) {
        failure = error;
      },
    });
    function verify() {
      check();
      if (failure) throw failure;
    }

    const total = seconds * fps;
    const { width, height } = canvas;
    const context = canvas.getContext("2d");
    const pixels = new Uint8Array((width * height * 3) / 2);
    try {
      encoder.configure(config);
      for (let index = 0; index < total; index++) {
        verify();
        draw(index, total, fps);
        const timestamp = Math.round((index * 1000000) / fps);
        const duration = Math.round(((index + 1) * 1000000) / fps) - timestamp;
        const frame = new VideoFrame(canvas, { timestamp, duration });
        try {
          encoder.encode(frame, { keyFrame: index % (fps * 2) === 0 });
        } finally {
          frame.close();
        }
        if (encoder.encodeQueueSize > 6) {
          // Limit queued frames and yield to the Cancel button.
          await encoder.flush();
        }
        if (index % 4 === 0) await delay();
      }
      await encoder.flush();
      verify();
      if (encodedFrames !== total)
        throw Error("The encoder dropped video frames.");
      if (pcm) {
        const audio = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: (e) => (failure = e),
        });
        try {
          audio.configure({
            codec: "mp4a.40.2",
            sampleRate: 48000,
            numberOfChannels: 1,
            bitrate: 96000,
          });
          for (let i = 0; i < pcm.length; i += 1024) {
            verify();
            const data = pcm.slice(i, i + 1024),
              a = new AudioData({
                format: "f32",
                sampleRate: 48000,
                numberOfChannels: 1,
                numberOfFrames: data.length,
                timestamp: Math.round((i * 1e6) / 48000),
                data,
              });
            audio.encode(a);
            a.close();
            if (audio.encodeQueueSize > 64) await delay();
          }
          await audio.flush();
          verify();
        } finally {
          if (audio.state !== "closed") audio.close();
        }
      }
      muxer.finalize();
      return {
        blob: new Blob([target.buffer], { type: "video/mp4" }),
        ext: "mp4",
        width: canvas.width,
        height: canvas.height,
        seconds,
        fps,
      };
    } finally {
      if (encoder.state !== "closed") encoder.close();
    }
  }

  window.KineticMP4 = { findConfig, render, unavailable };
})();
