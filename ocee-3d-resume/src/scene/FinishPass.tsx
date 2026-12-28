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
import { glHex, glNum, light } from "./daylight";

// The last step of the desktop picture, all in one pass: a hair of lens fringe
// at the edges, the palette grade, the vignette and the page's tint for
// the hour. Given to the composer one by one, the fringe took a pass of its own.
const FRAG = /* glsl */ `
const vec3 TOP = ${glHex(light.tint[0])};
const vec3 MID = ${glHex(light.tint[1])};
const vec3 LOW = ${glHex(light.tint[2])};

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
  // soft light from top to bottom, in the colours of the hour (daylight.ts)
  float y = 1.0 - uv.y;
  vec3 s = y < 0.42 ? mix( TOP, MID, y / 0.42 ) : mix( MID, LOW, ( y - 0.42 ) / 0.58 );
  vec3 d = mix( ( ( 16.0 * c - 12.0 ) * c + 4.0 ) * c, sqrt( c ), step( 0.25, c ) );
  vec3 soft = mix( c - ( 1.0 - 2.0 * s ) * c * ( 1.0 - c ), c + ( 2.0 * s - 1.0 ) * ( d - c ), step( 0.5, s ) );
  outputColor = vec4( decode( mix( c, soft, ${glNum(light.tintAmount)} ) ), inputColor.a );
}
`;

class PageTintEffect extends Effect {
  constructor() {
    super("PageTintEffect", FRAG, { blendFunction: BlendFunction.NORMAL });
  }
}

export function FinishPass({ grade = light.grade }: { grade?: number }) {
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
      new VignetteEffect({ offset: light.vignette[0], darkness: light.vignette[1] }),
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
