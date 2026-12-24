/* Device-side Motion JPEG AVI muxer. No dependencies or network services. */
(function (root) {
  "use strict";
  const text = (s) => new TextEncoder().encode(s);
  function nums(size, fn) {
    const a = new Uint8Array(size);
    fn(new DataView(a.buffer));
    return a;
  }
  const u32 = (n) => nums(4, (v) => v.setUint32(0, n, true));
  function chunk(id, parts) {
    const size = parts.reduce((n, p) => n + p.byteLength, 0);
    return [
      text(id),
      u32(size),
      ...parts,
      ...(size % 2 ? [new Uint8Array(1)] : []),
    ];
  }
  function list(type, parts) {
    return chunk("LIST", [text(type), ...parts]);
  }
  function mux(frames, w, h, fps) {
    const n = frames.length,
      max = Math.max(...frames.map((f) => f.byteLength));
    const avih = nums(56, (v) => {
      [
        Math.round(1e6 / fps),
        max * fps,
        0,
        16,
        n,
        0,
        1,
        max,
        w,
        h,
        0,
        0,
        0,
        0,
      ].forEach((x, i) => v.setUint32(i * 4, x, true));
    });
    const strh = nums(56, (v) => {
      new Uint8Array(v.buffer).set(text("vidsMJPG"));
      v.setUint32(20, 1, true);
      v.setUint32(24, fps, true);
      v.setUint32(32, n, true);
      v.setUint32(36, max, true);
      v.setUint32(40, 0xffffffff, true);
      v.setUint16(52, w, true);
      v.setUint16(54, h, true);
    });
    const strf = nums(40, (v) => {
      v.setUint32(0, 40, true);
      v.setInt32(4, w, true);
      v.setInt32(8, h, true);
      v.setUint16(12, 1, true);
      v.setUint16(14, 24, true);
      new Uint8Array(v.buffer).set(text("MJPG"), 16);
      v.setUint32(20, max, true);
    });
    const hdrl = list("hdrl", [
      ...chunk("avih", [avih]),
      ...list("strl", [...chunk("strh", [strh]), ...chunk("strf", [strf])]),
    ]);
    const movie = [],
      index = [];
    let offset = 4;
    for (const f of frames) {
      movie.push(...chunk("00dc", [f]));
      index.push(
        nums(16, (v) => {
          new Uint8Array(v.buffer).set(text("00dc"));
          v.setUint32(4, 16, true);
          v.setUint32(8, offset, true);
          v.setUint32(12, f.length, true);
        }),
      );
      offset += 8 + f.length + (f.length % 2);
    }
    const parts = [
      text("AVI "),
      ...hdrl,
      ...list("movi", movie),
      ...chunk("idx1", index),
    ];
    return new Blob(
      [
        text("RIFF"),
        u32(parts.reduce((n, p) => n + p.byteLength, 0)),
        ...parts,
      ],
      { type: "video/x-msvideo" },
    );
  }
  root.KineticAVI = { mux };
})(window);
