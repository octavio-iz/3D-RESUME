import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import {
  BlendFunction,
  ChromaticAberrationEffect,
  Effect,
  EffectPass,
  VignetteEffect,
} from "postprocessing";
import { buildMoebiusLut, PaletteLutEffect } from "./PaletteLut";

// The last step of the desktop picture, all in one pass: a hair of lens fringe
// at the edges, the palette grade, the vignette and the page's warm-to-aqua
// tint. Given to the composer one by one, the fringe took a pass of its own.
const FRAG = /* glsl */ `
const vec3 TOP = vec3( 0.9608, 0.8314, 0.7843 ); // #f5d4c8
const vec3 MID = vec3( 0.8627, 0.8157, 0.9333 ); // #dcd0ee
const vec3 LOW = vec3( 0.4471, 0.8118, 0.8235 ); // #72cfd2

vec3 encode( vec3 c ) {
  return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
}
vec3 decode( vec3 c ) {
  return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, c ) );
}

void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) {
  // on the colours as the screen shows them, like the CSS this replaces
  vec3 c = encode( clamp( inputColor.rgb, 0.0, 1.0 ) );
  c = clamp( ( c - 0.5 ) * 1.03 + 0.5, 0.0, 1.0 ); // contrast
  float l = dot( c, vec3( 0.213, 0.715, 0.072 ) );
  c = clamp( mix( vec3( l ), c, 1.05 ), 0.0, 1.0 ); // saturation
  c = min( c * 1.02, 1.0 ); // brightness
  // soft light, 20%, from blush at the top through lilac to aqua
  float y = 1.0 - uv.y;
  vec3 s = y < 0.42 ? mix( TOP, MID, y / 0.42 ) : mix( MID, LOW, ( y - 0.42 ) / 0.58 );
  vec3 d = mix( ( ( 16.0 * c - 12.0 ) * c + 4.0 ) * c, sqrt( c ), step( 0.25, c ) );
  vec3 soft = mix( c - ( 1.0 - 2.0 * s ) * c * ( 1.0 - c ), c + ( 2.0 * s - 1.0 ) * ( d - c ), step( 0.5, s ) );
  outputColor = vec4( decode( mix( c, soft, 0.2 ) ), inputColor.a );
}
`;

class PageTintEffect extends Effect {
  constructor() {
    super("PageTintEffect", FRAG, { blendFunction: BlendFunction.NORMAL });
  }
}

export function FinishPass({ grade = 0.85 }: { grade?: number }) {
  const camera = useThree((s) => s.camera);
  const { pass, lut } = useMemo(() => {
    const lut = buildMoebiusLut();
    const pass = new EffectPass(
      camera,
      new ChromaticAberrationEffect({
        blendFunction: BlendFunction.NORMAL,
        offset: new THREE.Vector2(0.0005, 0.0005),
        radialModulation: true,
        modulationOffset: 0.45,
      }),
      new PaletteLutEffect(lut, grade, camera),
      new VignetteEffect({ offset: 0.22, darkness: 0.42 }),
      new PageTintEffect(),
    );
    return { pass, lut };
  }, [camera, grade]);
  useEffect(
    () => () => {
      pass.dispose();
      lut.dispose();
    },
    [pass, lut],
  );
  return <primitive object={pass} dispose={null} />;
}
