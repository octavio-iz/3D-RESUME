import { forwardRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { FRONT, snapToPalette } from "./palette";

// Desktop-only 3D colour-lookup pass (B4): pulls lit surfaces, sky, shadows
// and fog into the same blue-leaning Miami–Moebius pastel box. Built once as
// a 16³ Data3DTexture in code (no download; zero phone cost).
const SIZE = 16;

// middle of the raised Kiosco script (see the sign in House.tsx)
const SIGN_POS = new THREE.Vector3(-1.6, 2.825, FRONT + 0.135);

const FRAG = /* glsl */ `
uniform highp sampler3D uLut;
uniform float uStrength;
uniform mat4 uClipToWorld;
uniform vec3 uSignPos;

void mainImage( const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor ) {
  vec3 base = clamp( inputColor.rgb, 0.0, 1.0 );
  vec3 hdr = max( inputColor.rgb - 1.0, 0.0 );
  vec3 srgb = pow( base, vec3( 1.0 / 2.2 ) );
  // map [0,1] to texel centres so boundary colours never extrapolate
  vec3 coord = ( srgb * 15.0 + 0.5 ) / 16.0;
  vec3 graded = pow( texture( uLut, coord ).rgb, vec3( 2.2 ) );
  // the dark lettering on the Kiosco sign keeps its own near-black: the grade
  // would turn it purple. Found by its place in the world, so nothing else
  // in the scene is left out.
  vec4 wp = uClipToWorld * vec4( vec3( uv, depth ) * 2.0 - 1.0, 1.0 );
  vec3 d = abs( wp.xyz / wp.w - uSignPos );
  float onSign = step( d.x, 1.2 ) * step( d.y, 0.37 ) * step( d.z, 0.04 );
  float dark = 1.0 - smoothstep( 0.05, 0.16, max( base.r, max( base.g, base.b ) ) );
  outputColor = vec4( mix( base, graded, uStrength * ( 1.0 - onSign * dark ) ) + hdr, inputColor.a );
}
`;

function buildMoebiusLut(): THREE.Data3DTexture {
  const data = new Uint8Array(SIZE * SIZE * SIZE * 4);
  const c = new THREE.Color();
  const snapped = new THREE.Color();
  const shadowTint = new THREE.Color("#3b3066"); // cool lavender-plum shade
  const skyTint = new THREE.Color("#e8f4ff"); // airy Miami blue midtone lift
  const creamTint = new THREE.Color("#fff5e6"); // warm sun-bleached cream high

  let idx = 0;
  for (let bi = 0; bi < SIZE; bi++) {
    for (let gi = 0; gi < SIZE; gi++) {
      for (let ri = 0; ri < SIZE; ri++) {
        // LUT coordinates are sRGB; convert to linear for colour math
        c.setRGB(ri / (SIZE - 1), gi / (SIZE - 1), bi / (SIZE - 1), THREE.SRGBColorSpace);
        const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

        // gentle pull toward the locked 16-swatch palette so textures & fog cohere
        snapToPalette(c, snapped);
        c.lerp(snapped, 0.22);

        // split-tone cohesion: lavender shadows, clean cool-pastel mids, cream highs
        const sh = Math.max(0, 1 - lum / 0.28);
        const hi = Math.max(0, (lum - 0.55) / 0.45);
        const mid = Math.max(0, 1 - Math.abs(lum - 0.42) / 0.42);
        c.lerp(shadowTint, sh * 0.11);
        c.lerp(skyTint, mid * 0.05);
        c.lerp(creamTint, hi * 0.08);

        // store back in sRGB for smooth hardware trilinear lookup
        c.convertLinearToSRGB();
        data[idx++] = Math.round(THREE.MathUtils.clamp(c.r, 0, 1) * 255);
        data[idx++] = Math.round(THREE.MathUtils.clamp(c.g, 0, 1) * 255);
        data[idx++] = Math.round(THREE.MathUtils.clamp(c.b, 0, 1) * 255);
        data[idx++] = 255;
      }
    }
  }
  const tex = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

class PaletteLutEffect extends Effect {
  constructor(
    lut: THREE.Data3DTexture,
    strength: number,
    private view: THREE.Camera,
  ) {
    super("PaletteLutEffect", FRAG, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ["uLut", new THREE.Uniform(lut)],
        ["uStrength", new THREE.Uniform(strength)],
        ["uClipToWorld", new THREE.Uniform(new THREE.Matrix4())],
        ["uSignPos", new THREE.Uniform(SIGN_POS)],
      ]),
    });
  }
  update() {
    this.uniforms
      .get("uClipToWorld")!
      .value.multiplyMatrices(this.view.matrixWorld, this.view.projectionMatrixInverse);
  }
}

export const PaletteLut = forwardRef<PaletteLutEffect, { strength?: number }>(function PaletteLut(
  { strength = 0.85 },
  ref,
) {
  const lut = useMemo(buildMoebiusLut, []);
  const camera = useThree((s) => s.camera);
  const effect = useMemo(() => new PaletteLutEffect(lut, strength, camera), [lut, strength, camera]);
  useEffect(() => () => lut.dispose(), [lut]);
  return <primitive ref={ref} object={effect} dispose={null} />;
});
