export const W = 1440;
export const H = 1152;
export const F = 1880;

const vertex = `#version 300 es
precision highp float;
uniform vec4 rect, pose;
uniform vec3 camera;
out vec2 uv;
out float depth;
const vec2 corners[6] = vec2[6](
  vec2(0,0),vec2(1,0),vec2(0,1),
  vec2(0,1),vec2(1,0),vec2(1,1));
void main() {
  uv = corners[gl_VertexID];
  vec2 p = rect.xy + uv * rect.zw;
  float localY = p.y - pose.y;
  float y = pose.y + localY * cos(pose.w) - camera.x;
  float z = pose.z - localY * sin(pose.w);
  float sine = sin(camera.z), cosine = cos(camera.z);
  depth = camera.y - y * sine - z * cosine;
  gl_Position = vec4((p.x - 720.) * 1880. / 720.,
    -(y * cosine - z * sine) * 1880. / 576., 0., depth);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D image;
uniform vec4 rect, effect;
uniform vec3 texel, paper;
uniform float focusDepth, paintHeight, lowerFade;
uniform int mode;
in vec2 uv;
in float depth;
out vec4 color;

float rounded(vec2 p, vec2 size, float r) {
  vec2 q = abs(p - size * .5) - size * .5 + r;
  return length(max(q,0.)) + min(max(q.x,q.y),0.) - r;
}

vec4 blurSample(float radius) {
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  if (radius < .85) return textureGrad(image, uv, dx, dy);
  float sampleScale = max(1., radius * .17);
  vec4 value = vec4(0.);
  for (int i=0;i<40;i++) {
    float a = float(i) * 2.39996323;
    float r = sqrt((float(i) + .5) / 40.) * radius;
    vec2 offset = r * vec2(cos(a),sin(a));
    value += textureGrad(image, uv + dx * offset.x + dy * offset.y, dx * sampleScale, dy * sampleScale);
  }
  return value / 40.;
}

void main() {
  if (mode == 2) {
    float edge = rounded(uv * rect.zw - effect.z, rect.zw - 2. * effect.z, effect.y);
    float a = effect.x * exp(-pow(max(0.,edge) / effect.w, 1.52));
    color = vec4(vec3(.102,.129,.2)*a,a);
    return;
  }
  float r = mode == 1 ? effect.w * 1880. / max(depth, 10.) :
    clamp((focusDepth-depth) * (depth < focusDepth ? 75. : -6.) / max(depth,10.), 0., 120.);
  r = min(120., r + texel.z);
  vec4 c = blurSample(r);
  if (mode == 1) {
    float a = c.a * effect.x;
    color = vec4(vec3(.102,.129,.2)*a,a);
    return;
  }
  if (mode == 3) {
    float a = c.a * effect.x;
    color = vec4(vec3(.99,.99,.97)*a,a);
    return;
  }
  float edge = rounded(uv * rect.zw, vec2(rect.z,paintHeight), effect.y);
  float clip = effect.y > 0. ? 1. - smoothstep(-1.,1.,edge) : 1.;
  if (lowerFade > 0.) {
    float cover = smoothstep(paintHeight - 12.,paintHeight + 30.,uv.y * rect.w) * lowerFade;
    c.rgb = mix(c.rgb,paper*c.a,cover);
    c *= 1. - cover * lowerFade;
  }
  color = c * clip * effect.x;
}`;

export function renderer(canvas) {
  const gl = canvas.getContext('webgl2', {alpha:true, antialias:true, depth:false, preserveDrawingBuffer:true});
  if (!gl) throw new Error('This preview needs WebGL2.');
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.clearColor(0,0,0,0);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const loc = Object.fromEntries(['rect','pose','camera','effect','texel','paper','focusDepth','paintHeight','lowerFade','mode']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  gl.uniform3f(loc.paper, .973,.973,.957);

  async function texture(url, {vectorSize=0, transparentMargin=0}={}) {
    const img = new Image();
    img.src = url;
    await img.decode();
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    let bitmap = img;
    if (vectorSize || Math.max(img.width,img.height) > max) {
      bitmap = document.createElement('canvas');
      const scale = (vectorSize || max) / Math.max(img.width,img.height);
      const width = Math.floor(img.width * scale), height = Math.floor(img.height * scale);
      bitmap.width = width + 2*transparentMargin;
      bitmap.height = height + 2*transparentMargin;
      bitmap.getContext('2d').drawImage(img,transparentMargin,transparentMargin,width,height);
    }
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(16, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }

  function draw(image, box, {z=0, tilt=0, pivot=box.y+box.height/2, opacity=1, radius=0,
    mode=0, margin=0, blur=0, defocus=0, paintHeight=box.height, lowerFade=0}={}) {
    if (opacity <= 0) return;
    gl.bindTexture(gl.TEXTURE_2D,image);
    gl.uniform4f(loc.rect,box.x,box.y,box.width,box.height);
    gl.uniform4f(loc.pose,0,pivot,z,tilt);
    gl.uniform4f(loc.effect,opacity,radius,margin,blur);
    gl.uniform3f(loc.texel,0,0,defocus);
    gl.uniform1f(loc.paintHeight,paintHeight);
    gl.uniform1f(loc.lowerFade,lowerFade);
    gl.uniform1i(loc.mode,mode);
    gl.drawArrays(gl.TRIANGLES,0,6);
  }
  function camera({target,distance,angle,focus=distance}) {
    gl.uniform3f(loc.camera,target,distance,angle);
    gl.uniform1f(loc.focusDepth,focus);
  }
  return {texture,draw,camera,clear:()=>gl.clear(gl.COLOR_BUFFER_BIT)};
}
