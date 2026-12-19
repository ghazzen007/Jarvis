import * as THREE from 'three';

// A quad that shows one rectangle of a pixel-art atlas, with hit-flash and tint in the shader.
// Origin is the bottom-left corner so placing by feet is trivial.

const geo = new THREE.PlaneGeometry(1, 1);
geo.translate(0.5, 0.5, 0);

const vert = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const frag = /* glsl */`
uniform sampler2D map;
uniform vec4 rect;      // u0, v0, du, dv in texture space
uniform float flash;    // 0..1 mix to white
uniform vec3 tint;
uniform float tintAmt;
uniform float opacity;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, rect.xy + vUv * rect.zw);
  if (c.a < 0.5) discard;
  vec3 col = mix(c.rgb, tint, tintAmt);
  col = mix(col, vec3(1.0), flash);
  gl_FragColor = vec4(col, opacity);
}`;

/** gy: height of the frame's bottom above the ground line (airborne > 0, dust below feet < 0).
 *  hb: hitbox drawn in this frame (slash trail / fire) relative to anchor + ground, facing right. */
export interface Frame { x: number; y: number; w: number; h: number; ax: number; gy?: number; hb?: [number, number, number, number] | null }

export class PixelSprite {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private tw: number;
  private th: number;

  constructor(tex: THREE.Texture, order: number, additive = false) {
    const img = tex.image as { width: number; height: number };
    this.tw = img.width; this.th = img.height;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: tex }, rect: { value: new THREE.Vector4(0, 0, 1, 1) },
        flash: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) }, tintAmt: { value: 0 }, opacity: { value: 1 },
      },
      vertexShader: vert, fragmentShader: frag,
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
  }

  /** Show frame f with its anchor (ax, bottom) at world (x, y). dir = 1 right, -1 mirrored. */
  draw(f: Frame, x: number, y: number, dir: number) {
    const r = this.mat.uniforms.rect.value as THREE.Vector4;
    r.set(f.x / this.tw, 1 - (f.y + f.h) / this.th, f.w / this.tw, f.h / this.th);
    const m = this.mesh;
    m.position.set(Math.round(x) + (dir > 0 ? -f.ax : f.ax), Math.round(y), 0);
    m.scale.set(dir * f.w, f.h, 1);
    m.visible = true;
  }
  set flash(v: number) { this.mat.uniforms.flash.value = v; }
  set opacity(v: number) { this.mat.uniforms.opacity.value = v; }
  setTint(c: THREE.ColorRepresentation, amt: number) { (this.mat.uniforms.tint.value as THREE.Color).set(c); this.mat.uniforms.tintAmt.value = amt; }
  hide() { this.mesh.visible = false; }
}
