// A single pass samples the photograph already decoded by the responsive picture.
// Coordinates use CSS pixels so the glyphs and displacement keep their scale on high-DPI screens.
const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = vec2(position.x * .5 + .5, .5 - position.y * .5);
  gl_Position = vec4(position, 0., 1.);
}`;

const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D photo;
uniform vec2 size;
uniform vec2 crop;
uniform vec2 origin;
uniform vec2 cursor;
uniform float energy;
uniform float phase;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
  vec2 px = uv * size;
  vec2 offset = px - cursor;
  float radius = clamp(min(size.x, size.y) * .35, 95., 220.);
  float distanceFromCursor = length(offset) / radius;
  float envelope = (1. - smoothstep(.04, 1., distanceFromCursor)) * energy;
  vec2 flow = vec2(sin(offset.y * .026 + phase), cos(offset.x * .019 - phase * .65));
  vec2 bend = flow * (1.6 + sin(distanceFromCursor * 8. - phase)) * envelope;
  vec2 sampleUV = origin + (uv + bend / size) * crop;
  vec3 color = texture2D(photo, sampleUV).rgb;

  // An ordered grid of '.', ':', '-' and '+' follows the room's tonal structure.
  vec2 cell = floor(px / 10.);
  vec2 mark = mod(px, 10.) - 5.;
  float tone = dot(color, vec3(.2126, .7152, .0722));
  float kind = floor(clamp(tone * 3.5 + hash(cell) * .7, 0., 3.99));
  float ink = length(mark - vec2(0., 1.4));
  if (kind > .5) ink = min(ink, length(mark + vec2(0., 1.4)));
  if (kind > 1.5) ink = length(vec2(max(abs(mark.x) - 1.7, 0.), mark.y));
  if (kind > 2.5) ink = min(ink, length(vec2(mark.x, max(abs(mark.y) - 1.7, 0.))));
  float glyph = (1. - smoothstep(.2, 1.05, ink)) * smoothstep(.17, .77, hash(cell));
  vec3 pigment = mix(vec3(.09,.16,.15), vec3(.95,.95,.83), 1. - smoothstep(.35,.7,tone));
  color = mix(color, pigment, glyph * .30);
  // Two soft bands catch light at the edges of the moving lens.
  float band = exp(-16. * abs(distanceFromCursor - .43 - .035 * flow.x));
  float rim = exp(-21. * abs(distanceFromCursor - .70 - .025 * flow.y));
  color += vec3(.06,.10,.11) * band + vec3(.11,.07,.035) * rim;
  gl_FragColor = vec4(color, envelope * .9);
}`;

export function createRefraction(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext("webgl", {
    alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false,
    powerPreference: "low-power", failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  function dispose() {
    gl!.deleteTexture(texture);
    gl!.deleteBuffer(buffer);
    gl!.deleteProgram(program);
  }
  try {
    if (!program || !buffer || !texture) throw Error();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw Error();
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error();
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program,"position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    if (gl.getError() !== gl.NO_ERROR) throw Error();
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const cursor = uniform("cursor"), energy = uniform("energy"), phase = uniform("phase");
    const size = uniform("size"), crop = uniform("crop"), origin = uniform("origin");
    return {
      resize(width: number, height: number) {
        const resolution = Math.min(1, 1120 / width, 700 / height);
        canvas.width = Math.max(1, Math.round(width * resolution));
        canvas.height = Math.max(1, Math.round(height * resolution));
        gl.viewport(0, 0, canvas.width, canvas.height);
        const cover = Math.max(width / image.naturalWidth, height / image.naturalHeight);
        const u = width / (image.naturalWidth * cover), v = height / (image.naturalHeight * cover);
        const [x, y] = getComputedStyle(image).objectPosition.split(" ").map(value => parseFloat(value) / 100);
        gl.uniform2f(size, width, height);
        gl.uniform2f(crop, u, v);
        gl.uniform2f(origin, (1 - u) * x, (1 - v) * y);
      },
      draw(x: number, y: number, intensity: number, time: number) {
        gl.uniform2f(cursor, x, y);
        gl.uniform1f(energy, intensity);
        gl.uniform1f(phase, time);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      dispose,
    };
  } catch {
    dispose();
    return null;
  }
}
