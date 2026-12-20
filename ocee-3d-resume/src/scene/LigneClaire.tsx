import { forwardRef, useMemo } from "react";
import * as THREE from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";

// Moebius "ligne claire" ink lines (desktop only, in the Effects pass).
// Lines come from the depth buffer alone: the second difference of 1/depth
// is zero across any flat surface (so open floors and walls stay clean) and
// jumps at silhouettes and at creases such as wall corners, cornices, door
// frames and panel edges. Reading the depth buffer (not the normal pass) means
// cut-out leaves are outlined by their real shape, not their card. Lines fade
// out with distance so the far swamp and sky stay airy.
const FRAG = /* glsl */ `
uniform vec3 uInk;
uniform float uStrength;
uniform vec2 uFade;

float invZ( const in vec2 uv ) {
  return 1.0 / max( - getViewZ( readDepth( uv ) ), 1e-3 );
}

void mainImage( const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor ) {
  outputColor = inputColor;
  if ( depth >= 0.9999 ) return; // sky dome
  float z = - getViewZ( depth );
  vec2 t = texelSize;
  float i0 = 1.0 / max( z, 1e-3 );
  float iL = invZ( uv - vec2( t.x, 0.0 ) );
  float iR = invZ( uv + vec2( t.x, 0.0 ) );
  float iD = invZ( uv - vec2( 0.0, t.y ) );
  float iU = invZ( uv + vec2( 0.0, t.y ) );
  // relative curvature of 1/z along x and y
  float cx = abs( iL + iR - 2.0 * i0 ) / i0;
  float cy = abs( iD + iU - 2.0 * i0 ) / i0;
  float c = max( cx, cy );
  // a crease gives a small kink, a silhouette a big jump: both read as one weight
  float line = smoothstep( 0.001, 0.005, c );
  line *= 1.0 - smoothstep( uFade.x, uFade.y, z );
  outputColor.rgb = mix( inputColor.rgb, uInk, line * uStrength );
}
`;

class LigneClaireEffect extends Effect {
  constructor(strength: number, color: string, fade: [number, number]) {
    super("LigneClaireEffect", FRAG, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ["uInk", new THREE.Uniform(new THREE.Color(color))],
        ["uStrength", new THREE.Uniform(strength)],
        ["uFade", new THREE.Uniform(new THREE.Vector2(...fade))],
      ]),
    });
  }
}

type Props = { strength?: number; color?: string; fade?: [number, number] };
export const LigneClaire = forwardRef<LigneClaireEffect, Props>(function LigneClaire(
  { strength = 0.72, color = "#271d3a", fade = [26, 62] },
  ref,
) {
  const effect = useMemo(() => new LigneClaireEffect(strength, color, fade), [strength, color, fade[0], fade[1]]);
  return <primitive ref={ref} object={effect} dispose={null} />;
});
