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
uniform float atmosphere;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
  vec2 px = uv * size;
  vec2 offset = px - cursor;
  float radius = clamp(min(size.x, size.y) * .39, 125., 285.);
  float distanceFromCursor = length(offset) / radius;
  if (atmosphere < .01 && (distanceFromCursor > 1. || energy < .01)) {
    gl_FragColor = vec4(0.);
    return;
  }
  float edge = 1. - smoothstep(.12, 1., distanceFromCursor);
  float envelope = edge * energy;
  vec2 direction = offset / max(length(offset), 1.);
  vec2 swirl = vec2(-direction.y, direction.x);
  float drift = sin(offset.x * .017 + offset.y * .014 + phase * .43)
              + .45 * cos(offset.y * .027 - phase * .64);
  float ripple = sin(distanceFromCursor * 18. - phase * 1.35 + drift);
  vec2 bend = (direction * (6. * ripple - 10. * (1. - distanceFromCursor))
              + swirl * drift * 5.) * envelope;
  // A quiet, whole-surface drift remains when the pointer rests. It uses the same
  // texture and single pass; there are no particle textures or feedback buffers.
  vec2 tide = vec2(sin(uv.y * 6. + phase * .13), cos(uv.x * 5. - phase * .11));
  bend += tide * atmosphere * .65;
  vec2 sampleUV = origin + (uv + bend / size) * crop;
  vec3 color = texture2D(photo, sampleUV).rgb;

  // Tone and ordered thresholds resolve the surface into small architectural marks.
  vec2 cell = floor(px / 12.);
  vec2 mark = mod(px, 12.) - 6.;
  vec2 cellUV = (cell * 12. + 6.) / size;
  float tone = dot(texture2D(photo, origin + (cellUV + bend / size) * crop).rgb, vec3(.2126, .7152, .0722));
  float threshold = mod(cell.x + 2. * cell.y, 4.) / 4.;
  float kind = floor(clamp(tone * 3.9 + threshold * .9, 0., 3.99));
  float ink = length(mark - vec2(0., 1.8));
  if (kind > .5) ink = min(ink, length(mark + vec2(0., 1.8)));
  if (kind > 1.5) ink = length(vec2(max(abs(mark.x) - 2.35, 0.), mark.y));
  if (kind > 2.5) ink = min(ink, length(vec2(mark.x, max(abs(mark.y) - 2.35, 0.))));
  float glyph = (1. - smoothstep(.45, 1.35, ink)) * smoothstep(.04, .54, hash(cell));
  vec3 pigment = mix(vec3(.21,.27,.23), vec3(1.,.93,.78), 1. - smoothstep(.37,.86,tone));
  float veil = atmosphere * (.045 + .025 * (.5 + .5 * sin(uv.x * 4. + uv.y * 3. + phase * .12)));
  color = mix(color, pigment, glyph * mix(.34, .7, min(1., envelope * 2.)));

  // Broad specular bands refract existing room light through the moving lens.
  float caustic = exp(-13. * abs(distanceFromCursor - .39 - .063 * drift));
  float rim = exp(-17. * abs(distanceFromCursor - .69 + .034 * drift));
  color += (vec3(.11,.11,.08) * caustic + vec3(.1,.07,.04) * rim) * min(1., energy * 3.);
  gl_FragColor = vec4(color, min(.78, veil + envelope));
}`;

// CSS-pixel caps intentionally ignore devicePixelRatio. At most one 1120×700
// drawing surface and one 1280×800 source texture exist for this decorative pass.
const MAX_DRAW_WIDTH = 1120;
const MAX_DRAW_HEIGHT = 700;
const MAX_TEXTURE_WIDTH = 1280;
const MAX_TEXTURE_HEIGHT = 800;

export function createRefraction(canvas: HTMLCanvasElement, image: HTMLImageElement, ambient = false) {
  const gl = canvas.getContext("webgl", {
    alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false,
    powerPreference: "low-power", failIfMajorPerformanceCaveat: true,
    preserveDrawingBuffer: false,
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
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        throw Error();
      }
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
    const scale = Math.min(1, MAX_TEXTURE_WIDTH / image.naturalWidth, MAX_TEXTURE_HEIGHT / image.naturalHeight);
    if (scale < 1) {
      const sample = document.createElement("canvas");
      sample.width = Math.max(1, Math.floor(image.naturalWidth * scale));
      sample.height = Math.max(1, Math.floor(image.naturalHeight * scale));
      const context = sample.getContext("2d", { alpha: false });
      if (!context) throw Error();
      context.drawImage(image, 0, 0, sample.width, sample.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sample);
      // Release the temporary CPU surface immediately after upload.
      sample.width = sample.height = 1;
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    }
    if (gl.getError() !== gl.NO_ERROR) throw Error();
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const cursor = uniform("cursor"), energy = uniform("energy"), phase = uniform("phase");
    const size = uniform("size"), crop = uniform("crop"), origin = uniform("origin");
    gl.uniform1f(uniform("atmosphere"), ambient ? 0 : 1);
    return {
      resize(width: number, height: number) {
        if (width <= 0 || height <= 0) return;
        const resolution = Math.min(1, MAX_DRAW_WIDTH / width, MAX_DRAW_HEIGHT / height);
        const nextWidth = Math.max(1, Math.floor(width * resolution));
        const nextHeight = Math.max(1, Math.floor(height * resolution));
        // Resizing an unchanged canvas reallocates its drawing buffer.
        if (canvas.width !== nextWidth) canvas.width = nextWidth;
        if (canvas.height !== nextHeight) canvas.height = nextHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
        const cover = Math.max(width / image.naturalWidth, height / image.naturalHeight);
        const u = width / (image.naturalWidth * cover), v = height / (image.naturalHeight * cover);
        const [x, y] = ambient ? [.5, .5] : getComputedStyle(image).objectPosition.split(" ").map(value => parseFloat(value) / 100);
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
