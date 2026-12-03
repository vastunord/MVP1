import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { createRefraction } from "../src/components/hero-refraction.ts";

function fixture(t: TestContext, compiled = true) {
  const uploads: Array<{ width: number; height: number }> = [];
  const textures = new Set<object>();
  const buffers = new Set<object>();
  const programs = new Set<object>();
  const shaders = new Set<object>();
  let width = 300, height = 150, bufferWrites = 0, draws = 0;
  const samples: Array<{ width: number; height: number }> = [];
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    ARRAY_BUFFER: 5, STATIC_DRAW: 6, FLOAT: 7, TEXTURE_2D: 8,
    TEXTURE_WRAP_S: 9, TEXTURE_WRAP_T: 10, CLAMP_TO_EDGE: 11,
    TEXTURE_MIN_FILTER: 12, TEXTURE_MAG_FILTER: 13, LINEAR: 14,
    RGBA: 15, UNSIGNED_BYTE: 16, NO_ERROR: 0, TRIANGLES: 17,
    createProgram() { const value = {}; programs.add(value); return value; },
    createBuffer() { const value = {}; buffers.add(value); return value; },
    createTexture() { const value = {}; textures.add(value); return value; },
    createShader() { const value = {}; shaders.add(value); return value; },
    deleteProgram(value: object) { programs.delete(value); },
    deleteBuffer(value: object) { buffers.delete(value); },
    deleteTexture(value: object) { textures.delete(value); },
    deleteShader(value: object) { shaders.delete(value); },
    shaderSource() {}, compileShader() {}, attachShader() {}, linkProgram() {},
    getShaderParameter() { return compiled; }, getProgramParameter() { return true; },
    useProgram() {}, bindBuffer() {}, bufferData() {}, enableVertexAttribArray() {},
    getAttribLocation() { return 0; }, vertexAttribPointer() {}, bindTexture() {}, texParameteri() {},
    texImage2D(_target: number, _level: number, _internal: number, _format: number, _type: number,
      source: { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number }) {
      uploads.push({ width: source.naturalWidth ?? source.width ?? 0, height: source.naturalHeight ?? source.height ?? 0 });
    },
    getError() { return 0; }, getUniformLocation() { return {}; },
    uniform1f() {}, uniform2f() {}, viewport() {}, drawArrays() { draws++; },
  };
  const canvas = {
    get width() { return width; }, set width(value: number) { width = value; bufferWrites++; },
    get height() { return height; }, set height(value: number) { height = value; bufferWrites++; },
    getContext() { return gl; },
  };
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const previousStyle = Object.getOwnPropertyDescriptor(globalThis, "getComputedStyle");
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    createElement() {
      const sample = { width: 0, height: 0, getContext() { return { drawImage() {} }; } };
      samples.push(sample);
      return sample;
    },
  } });
  Object.defineProperty(globalThis, "getComputedStyle", { configurable: true, value: () => ({ objectPosition: "50% 58%" }) });
  t.after(() => {
    if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (previousStyle) Object.defineProperty(globalThis, "getComputedStyle", previousStyle);
    else Reflect.deleteProperty(globalThis, "getComputedStyle");
  });
  return {
    canvas: canvas as unknown as HTMLCanvasElement,
    image: { naturalWidth: 2048, naturalHeight: 1157 } as HTMLImageElement,
    uploads, textures, buffers, programs, shaders, samples,
    state: () => ({ width, height, bufferWrites, draws }),
  };
}

test("decorative renderer caps texture and drawing storage independently of a wide display", t => {
  const f = fixture(t);
  const renderer = createRefraction(f.canvas, f.image);
  assert.ok(renderer);
  renderer.resize(7680, 4320);
  assert.ok(f.state().width <= 1120);
  assert.ok(f.state().height <= 700);
  assert.equal(f.uploads.length, 1);
  assert.ok(f.uploads[0].width <= 1280);
  assert.ok(f.uploads[0].height <= 800);
  assert.deepEqual(f.samples.map(({ width, height }) => ({ width, height })), [{ width: 1, height: 1 }]);
  renderer.dispose();
});

test("idle and pointer frames reuse GPU resources and unchanged bounds do not reallocate", t => {
  const f = fixture(t);
  const renderer = createRefraction(f.canvas, f.image);
  assert.ok(renderer);
  renderer.resize(1440, 900);
  const writes = f.state().bufferWrites;
  for (let frame = 0; frame < 240; frame++) {
    renderer.resize(1440, 900);
    renderer.draw(600 + frame, 400, frame < 120 ? .2 : .55, frame / 12);
  }
  assert.equal(f.state().bufferWrites, writes);
  assert.equal(f.state().draws, 240);
  assert.equal(f.uploads.length, 1);
  assert.equal(f.textures.size, 1);
  assert.equal(f.buffers.size, 1);
  assert.equal(f.programs.size, 1);
  renderer.dispose();
  assert.equal(f.textures.size + f.buffers.size + f.programs.size + f.shaders.size, 0);
});

test("shader compilation failure leaves the photograph fallback without GPU resource leaks", t => {
  const f = fixture(t, false);
  assert.equal(createRefraction(f.canvas, f.image), null);
  assert.equal(f.textures.size + f.buffers.size + f.programs.size + f.shaders.size, 0);
  assert.equal(f.uploads.length, 0);
});
