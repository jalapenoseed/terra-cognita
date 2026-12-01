// All overlays and the hit tester use this same layout, including on rotation.
export function globeCenter(w: number, h: number): [number, number] {
  return [w * (w >= 1000 ? 0.6 : 0.5), h * (w < 650 && h > w ? 0.42 : 0.5)];
}

type Surface = HTMLImageElement | HTMLCanvasElement;
const vertex = `attribute vec2 vertex;
varying vec2 disk;
void main() { disk = vertex; gl_Position = vec4(vertex, 0., 1.); }`;
const fragment = `precision highp float;
uniform sampler2D atlas;
uniform vec3 rotation;
varying vec2 disk;
void main() {
  float zz = 1. - dot(disk, disk);
  if (zz < 0.) discard;
  float z = sqrt(zz);
  float lon = atan(disk.x, z * rotation.z - disk.y * rotation.y);
  float lat = asin(clamp(disk.y * rotation.z + z * rotation.y, -1., 1.));
  vec2 uv = vec2(fract(rotation.x + lon * 0.1591549431 + .5), .5 - lat * 0.3183098862);
  vec3 color = texture2D(atlas, uv).rgb;
  float light = clamp(.68 + .42 * dot(vec3(disk, z), vec3(-.47,.57,.67)), .52, 1.04);
  gl_FragColor = vec4(color * light, 1.);
}`;

// Pinch/drag normally sample the cached plate on the GPU. Browsers that only
// offer software WebGL use the bounded CPU renderer in Atlas instead.
export function globeRenderer() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  const program = gl.createProgram()!;
  const shaders = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((kind, i) => {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, [vertex, fragment][i]);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  shaders.forEach((shader) => gl.deleteShader(shader));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const loc = gl.getAttribLocation(program, "vertex");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const rotation = gl.getUniformLocation(program, "rotation");
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  let source: Surface | undefined;
  return {
    draw(base: Surface, lon: number, lat: number, size: number) {
      if (gl.isContextLost()) return null;
      if (source !== base) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          base,
        );
        if (gl.getError() !== gl.NO_ERROR) return null;
        source = base;
      }
      if (size !== canvas.width || size !== canvas.height)
        canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(
        rotation,
        lon / 360,
        Math.sin((lat * Math.PI) / 180),
        Math.cos((lat * Math.PI) / 180),
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

export function nightSky(w: number, h: number) {
  const tile = document.createElement("canvas");
  tile.width = w;
  tile.height = h;
  const ctx = tile.getContext("2d")!;
  const [cx, cy] = globeCenter(w, h);
  const sky = ctx.createRadialGradient(
    cx,
    cy,
    2,
    cx,
    cy,
    Math.max(w, h) * 0.81,
  );
  sky.addColorStop(0, "#193a4b");
  sky.addColorStop(0.58, "#102d3e");
  sky.addColorStop(1, "#081526");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  let seed = 5781;
  const random = () =>
    (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < Math.min(260, (w * h) / 4150); i++) {
    const x = random() * w,
      y = random() * h;
    const bright = random();
    ctx.fillStyle = `rgba(190,218,226,${0.2 + bright * 0.48})`;
    const r = bright > 0.94 ? 1.05 : 0.55;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (bright > 0.98) {
      ctx.fillStyle = "#afd7d033";
      ctx.fillRect(x - 3, y - 0.5, 6, 1);
      ctx.fillRect(x - 0.5, y - 3, 1, 6);
    }
  }
  return tile;
}

export function atmosphere(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
) {
  const spread = Math.min(34, Math.max(12, r * 0.09));
  const halo = ctx.createRadialGradient(
    cx,
    cy,
    Math.max(0, r - 1),
    cx,
    cy,
    r + spread,
  );
  halo.addColorStop(0, "#82dbdaaf");
  halo.addColorStop(0.17, "#57b0ba78");
  halo.addColorStop(0.5, "#4c89b02a");
  halo.addColorStop(1, "#467a9700");
  ctx.fillStyle = halo;
  ctx.fillRect(
    cx - r - spread,
    cy - r - spread,
    (r + spread) * 2,
    (r + spread) * 2,
  );
}

export function rim(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
) {
  const light = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  light.addColorStop(0, "#ecf4cf");
  light.addColorStop(0.45, "#9cd4d4");
  light.addColorStop(1, "#25647e");
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = light;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 0.6, 0, Math.PI * 2);
  ctx.stroke();
}
