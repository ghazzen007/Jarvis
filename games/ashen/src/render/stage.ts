import * as THREE from 'three';
import { VIEW_H } from '../config';

// Renders the world at a fixed low resolution (VIEW_H px tall) into a render target,
// then upscales to the screen with nearest filtering (crisp pixels) plus a soft bloom,
// vignette and a gentle colour grade. Bloom is what makes the blue fire glow.

const FS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT = /* glsl */`
uniform sampler2D src; varying vec2 vUv;
void main(){ vec3 c = texture2D(src, vUv).rgb; float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(0.55, 0.95, l), 1.0); }`;

const BLUR = /* glsl */`
uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
void main(){ vec3 s = texture2D(src, vUv).rgb * 0.227;
  s += texture2D(src, vUv + dir * 1.385).rgb * 0.316; s += texture2D(src, vUv - dir * 1.385).rgb * 0.316;
  s += texture2D(src, vUv + dir * 3.231).rgb * 0.070; s += texture2D(src, vUv - dir * 3.231).rgb * 0.070;
  gl_FragColor = vec4(s, 1.0); }`;

const COMPOSITE = /* glsl */`
uniform sampler2D scene; uniform sampler2D bloom; uniform float bloomAmt; uniform float flash; uniform vec3 flashCol; uniform float time;
varying vec2 vUv;
void main(){
  vec3 c = texture2D(scene, vUv).rgb + texture2D(bloom, vUv).rgb * bloomAmt;
  c = mix(c, c * vec3(0.92, 0.96, 1.08) + vec3(0.0, 0.004, 0.018), 0.6);   // cool night grade, lifted blacks
  vec2 d = vUv - 0.5; c *= 1.0 - dot(d, d) * 0.85;                         // vignette
  c += (fract(sin(dot(vUv * 731.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018; // film grain
  c = mix(c, flashCol, flash);
  gl_FragColor = vec4(c, 1.0);
}`;

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  W = 640;
  readonly H = VIEW_H;
  private rtScene!: THREE.WebGLRenderTarget;
  private rtA!: THREE.WebGLRenderTarget;
  private rtB!: THREE.WebGLRenderTarget;
  private fsScene = new THREE.Scene();
  private fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private mBright: THREE.ShaderMaterial;
  private mBlur: THREE.ShaderMaterial;
  readonly mComp: THREE.ShaderMaterial;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x06070f, 1);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // atlas colours are shown exactly as drawn
    this.mBright = new THREE.ShaderMaterial({ uniforms: { src: { value: null } }, vertexShader: FS_VERT, fragmentShader: BRIGHT });
    this.mBlur = new THREE.ShaderMaterial({ uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: FS_VERT, fragmentShader: BLUR });
    this.mComp = new THREE.ShaderMaterial({
      uniforms: { scene: { value: null }, bloom: { value: null }, bloomAmt: { value: 0.85 }, flash: { value: 0 }, flashCol: { value: new THREE.Color(1, 1, 1) }, time: { value: 0 } },
      vertexShader: FS_VERT, fragmentShader: COMPOSITE,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mComp);
    this.fsScene.add(this.quad);
    this.resize();
  }

  /** Width of the logical view follows the screen's aspect ratio (height is fixed). */
  resize() {
    const vw = innerWidth, vh = innerHeight;
    const portrait = vh > vw;
    this.W = portrait ? 560 : Math.round(Math.min(840, Math.max(560, (VIEW_H * vw) / vh)));
    const scale = portrait ? vw / this.W : Math.min(vw / this.W, vh / this.H);
    const cssW = Math.floor(this.W * scale), cssH = Math.floor(this.H * scale);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(cssW, cssH, true);
    const mk = (w: number, h: number, nearest: boolean) => new THREE.WebGLRenderTarget(w, h, {
      minFilter: nearest ? THREE.NearestFilter : THREE.LinearFilter, magFilter: nearest ? THREE.NearestFilter : THREE.LinearFilter,
      depthBuffer: false, generateMipmaps: false, type: THREE.HalfFloatType,
    });
    this.rtScene?.dispose(); this.rtA?.dispose(); this.rtB?.dispose();
    this.rtScene = mk(this.W, this.H, true);
    this.rtA = mk(this.W >> 1, this.H >> 1, false);
    this.rtB = mk(this.W >> 1, this.H >> 1, false);
    const c = this.camera; c.left = -this.W / 2; c.right = this.W / 2; c.top = this.H / 2; c.bottom = -this.H / 2; c.updateProjectionMatrix();
    return { cssW, cssH };
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.fsScene, this.fsCam);
  }

  render(time: number) {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene); r.clear(); r.render(this.scene, this.camera);
    this.mBright.uniforms.src.value = this.rtScene.texture; this.pass(this.mBright, this.rtA);
    for (let i = 0; i < 2; i++) {
      this.mBlur.uniforms.src.value = this.rtA.texture; (this.mBlur.uniforms.dir.value as THREE.Vector2).set(1 / this.rtA.width, 0); this.pass(this.mBlur, this.rtB);
      this.mBlur.uniforms.src.value = this.rtB.texture; (this.mBlur.uniforms.dir.value as THREE.Vector2).set(0, 1 / this.rtA.height); this.pass(this.mBlur, this.rtA);
    }
    this.mComp.uniforms.scene.value = this.rtScene.texture; this.mComp.uniforms.bloom.value = this.rtA.texture; this.mComp.uniforms.time.value = time % 100;
    this.pass(this.mComp, null);
  }
}

/** A 2D canvas drawn every frame and shown as a camera-locked plane (particles, flames, text). */
export class CanvasLayer {
  readonly canvas = document.createElement('canvas');
  readonly ctx: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture;
  readonly mesh: THREE.Mesh;
  constructor(order: number, additive: boolean) {
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false;
    this.tex.colorSpace = THREE.NoColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, premultipliedAlpha: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.mesh.renderOrder = order; this.mesh.frustumCulled = false;
  }
  size(w: number, h: number) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w; this.canvas.height = h; this.ctx.imageSmoothingEnabled = false;
      this.tex.dispose();
    }
    this.mesh.scale.set(w, h, 1);
  }
  begin() { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
  end(cx: number, cy: number) { this.mesh.position.set(cx, cy, 0); this.tex.needsUpdate = true; }
}
