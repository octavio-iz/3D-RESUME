import { forwardRef, useContext, useEffect, useMemo } from "react";
import * as THREE from "three";
import { EffectComposerContext } from "@react-three/postprocessing";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { cutOutNormals } from "./cutOutNormals";
import { light } from "./daylight";

// Moebius "ligne claire" ink lines (desktop only, in the Effects pass).
// Three kinds of line, each with its own weight, as an inker would draw them:
// - outlines: where the depth jumps (an object in front of another), read
//   two pixels out, so silhouettes come out bold
// - creases: where the surface folds (wall corners, cornices, door frames),
//   from the scene normals and the curvature of the depth buffer, one pixel
// - colour edges: where two flat colours meet on the same plane (tile and
//   trim, shirt and skin, sign lettering), thin and lighter
// Lines wobble a little along their length, like a pen, and fade with
// distance so the far swamp and sky stay airy.
const FRAG = /* glsl */ `
uniform vec3 uInk;
uniform float uStrength;
uniform vec2 uFade;
uniform sampler2D uNormals;
uniform float uHasNormals;

float invZ( const in vec2 uv ) {
  return 1.0 / max( - getViewZ( readDepth( uv ) ), 1e-3 );
}
float viewZ( const in vec2 uv ) {
  return max( - getViewZ( readDepth( uv ) ), 1e-3 );
}
vec3 nrm( const in vec2 uv ) {
  return texture2D( uNormals, uv ).xyz * 2.0 - 1.0;
}
float lumaAt( const in vec2 uv ) {
  return dot( texture2D( inputBuffer, uv ).rgb, vec3( 0.299, 0.587, 0.114 ) );
}
float hash12( vec2 p ) {
  return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
}

void mainImage( const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor ) {
  outputColor = inputColor;
  if ( depth >= 0.9999 ) return; // sky dome
  float z = - getViewZ( depth );
  vec2 t = texelSize;
  // pen wobble: the sample offsets drift by up to half a pixel, in blobs a
  // few pixels long, so lines aren't machine-perfect
  vec2 cell = floor( uv / t / 6.0 );
  vec2 jit = ( vec2( hash12( cell ), hash12( cell + 17.0 ) ) - 0.5 ) * t;

  // creases: curvature of 1/z (zero across any flat surface)
  // read with the same wobble as its neighbours: without it, sloping ground
  // counted as a fold here and there and came out as small grey specks
  float i0 = invZ( uv + jit );
  float iL = invZ( uv - vec2( t.x, 0.0 ) + jit );
  float iR = invZ( uv + vec2( t.x, 0.0 ) + jit );
  float iD = invZ( uv - vec2( 0.0, t.y ) + jit );
  float iU = invZ( uv + vec2( 0.0, t.y ) + jit );
  float c = max( abs( iL + iR - 2.0 * i0 ), abs( iD + iU - 2.0 * i0 ) ) / i0;
  float crease = smoothstep( 0.0015, 0.006, c );

  // creases from the normals: a fold of more than about 40 degrees
  if ( uHasNormals > 0.5 ) {
    vec3 n0 = nrm( uv );
    float d = min(
      min( dot( n0, nrm( uv + vec2( t.x, 0.0 ) + jit ) ), dot( n0, nrm( uv - vec2( t.x, 0.0 ) + jit ) ) ),
      min( dot( n0, nrm( uv + vec2( 0.0, t.y ) + jit ) ), dot( n0, nrm( uv - vec2( 0.0, t.y ) + jit ) ) )
    );
    crease = max( crease, smoothstep( 0.82, 0.62, d ) );
  }

  // outlines: something clearly in front within two pixels (bold line)
  vec2 t2 = t * 2.0;
  float zn = min( min( viewZ( uv + vec2( t2.x, 0.0 ) ), viewZ( uv - vec2( t2.x, 0.0 ) ) ),
                  min( viewZ( uv + vec2( 0.0, t2.y ) ), viewZ( uv - vec2( 0.0, t2.y ) ) ) );
  float outline = smoothstep( 0.03, 0.08, ( z - zn ) / z );

  // colour edges: a step in brightness between flat colour planes
  float l0 = lumaAt( uv );
  float g = max( abs( lumaAt( uv + vec2( t.x, 0.0 ) ) - l0 ), abs( lumaAt( uv + vec2( 0.0, t.y ) ) - l0 ) );
  float colourEdge = smoothstep( 0.2, 0.36, g ) * 0.4;

  float line = max( max( outline, crease * 0.85 ), colourEdge );
  // a little variation in pressure along each line
  line *= 0.8 + 0.2 * hash12( cell + 3.0 );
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
        ["uNormals", new THREE.Uniform(null)],
        ["uHasNormals", new THREE.Uniform(0)],
      ]),
    });
  }
}

type Props = { strength?: number; color?: string; fade?: [number, number] };
export const LigneClaire = forwardRef<LigneClaireEffect, Props>(function LigneClaire(
  { strength = light.ink, color = light.inkColor, fade = [26, 62] },
  ref,
) {
  const effect = useMemo(() => new LigneClaireEffect(strength, color, fade), [strength, color, fade[0], fade[1]]);
  // the composer's normal pass (it is on for the ambient occlusion anyway)
  const { normalPass } = useContext(EffectComposerContext);
  useEffect(() => {
    cutOutNormals(normalPass);
    const tex = normalPass?.texture ?? null;
    effect.uniforms.get("uNormals")!.value = tex;
    effect.uniforms.get("uHasNormals")!.value = tex ? 1 : 0;
  }, [effect, normalPass]);
  return <primitive ref={ref} object={effect} dispose={null} />;
});
