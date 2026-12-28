import { forwardRef, useContext, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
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
// Lines fade with distance so the far swamp and sky stay airy.
//
// Steady lines (Ocee, Dec 28): each pixel is the average of four ink samples,
// read from a depth and normal picture finer than the screen. With one sample
// a pixel was either ink or not, so every slanted post had stair steps, and
// the steps ran up and down it whenever the camera drifted. For the same
// reason nothing here may be tied to the screen (the old pen wobble was) or
// switch from no line to full line at a hard threshold.
const FRAG = /* glsl */ `
uniform vec3 uInk;
uniform float uStrength;
uniform vec2 uFade;
uniform sampler2D uNormals;
uniform sampler2D uDepth;

float zAt( const in vec2 uv ) {
  return max( - getViewZ( texture2D( uDepth, uv ).r ), 1e-3 );
}
vec3 nrm( const in vec2 uv ) {
  return texture2D( uNormals, uv ).xyz * 2.0 - 1.0;
}
float lumaAt( const in vec2 uv ) {
  return dot( texture2D( inputBuffer, uv ).rgb, vec3( 0.299, 0.587, 0.114 ) );
}

// the middle of the pixel of the fine picture that uv falls in
vec2 snap( const in vec2 uv ) {
  vec2 size = vec2( textureSize( uDepth, 0 ) );
  return ( floor( uv * size ) + 0.5 ) / size;
}
// how much 1/z bends between three points on a row or a column: zero across
// any flat surface. The points are not evenly spaced (the fine picture's
// pixels don't line up with the screen's), so each slope counts its own step,
// or level ground would fill with stripes.
float bend( const in vec2 a, const in vec2 b, const in vec2 c, const in float ib, const in float px ) {
  return px * abs( ( 1.0 / zAt( c ) - ib ) / max( distance( b, c ), 1e-7 ) - ( ib - 1.0 / zAt( a ) ) / max( distance( a, b ), 1e-7 ) );
}

float inkAt( const in vec2 at ) {
  vec2 uv = snap( at );
  float z = zAt( uv );
  if ( z >= uFade.y ) return 0.0; // the far swamp and the sky dome
  vec2 x = vec2( texelSize.x, 0.0 );
  vec2 y = vec2( 0.0, texelSize.y );

  // creases: curvature of 1/z
  float c = z * max( bend( snap( at - x ), uv, snap( at + x ), 1.0 / z, texelSize.x ),
                     bend( snap( at - y ), uv, snap( at + y ), 1.0 / z, texelSize.y ) );
  float crease = smoothstep( 0.0015, 0.006, c );
  // creases from the normals: a fold of more than about 40 degrees
  vec3 n0 = nrm( uv );
  float d = min( min( dot( n0, nrm( uv + x ) ), dot( n0, nrm( uv - x ) ) ),
                 min( dot( n0, nrm( uv + y ) ), dot( n0, nrm( uv - y ) ) ) );
  crease = max( crease, smoothstep( 0.82, 0.62, d ) );

  // outlines: something clearly in front within two pixels (bold line)
  x *= 2.0;
  y *= 2.0;
  float zn = min( min( zAt( uv + x ), zAt( uv - x ) ), min( zAt( uv + y ), zAt( uv - y ) ) );
  float outline = smoothstep( 0.03, 0.08, ( z - zn ) / z );

  return max( outline, crease * 0.85 ) * ( 1.0 - smoothstep( uFade.x, uFade.y, z ) );
}

void mainImage( const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor ) {
  vec2 q = texelSize * 0.25;
  float line = 0.25 * ( inkAt( uv - q ) + inkAt( uv + q )
                      + inkAt( uv + vec2( q.x, - q.y ) ) + inkAt( uv + vec2( - q.x, q.y ) ) );

  // colour edges: a step in brightness between flat colour planes
  if ( depth < 0.9999 ) {
    float l0 = lumaAt( uv );
    float g = max( abs( lumaAt( uv + vec2( texelSize.x, 0.0 ) ) - l0 ), abs( lumaAt( uv + vec2( 0.0, texelSize.y ) ) - l0 ) );
    float edge = smoothstep( 0.12, 0.6, g ) * 0.4;
    line = max( line, edge * ( 1.0 - smoothstep( uFade.x, uFade.y, zAt( uv ) ) ) );
  }

  outputColor = vec4( mix( inputColor.rgb, uInk, line * uStrength * 0.9 ), inputColor.a );
}
`;

// How fine the depth and normal picture is, in its own pixels per screen
// point: twice the screen's on a 1x picture, less on a sharp display, which
// needs it less and would pay the most for it.
const FINE = 2.5;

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
        ["uDepth", new THREE.Uniform(null)],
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
  const dpr = useThree((s) => s.viewport.dpr);
  useLayoutEffect(() => {
    if (!normalPass) return;
    cutOutNormals(normalPass);
    const target = (normalPass as unknown as { renderTarget: THREE.WebGLRenderTarget }).renderTarget;
    if (!target.depthTexture) {
      target.depthTexture = new THREE.DepthTexture(target.width, target.height, THREE.UnsignedIntType);
      target.dispose(); // made again, with its depth kept
    }
    effect.uniforms.get("uNormals")!.value = normalPass.texture;
    effect.uniforms.get("uDepth")!.value = target.depthTexture;
  }, [effect, normalPass]);
  useLayoutEffect(() => {
    if (normalPass) normalPass.resolution.scale = Math.min(2, Math.max(1, FINE / dpr));
  }, [normalPass, dpr]);
  return <primitive ref={ref} object={effect} dispose={null} />;
});
