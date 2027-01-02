import * as THREE from "three";
import { glNum, glVec, lampCode, light } from "./daylight";
import { FRONT } from "./palette";

// Real-looking surfaces without image downloads. Every standard material in the
// scene gets a small shader patch that reads one tiny generated noise texture
// in world space (triplanar), so detail keeps a real-world scale even after
// StaticBatch merges meshes. Each surface kind tints the colour, varies the
// roughness and adds a bump, e.g. stucco grain, polished tiles with grout,
// asphalt grit, wood grain or brushed metal.
export type Surface =
  | "none"
  | "plaster"
  | "stucco"
  | "tile"
  | "asphalt"
  | "concrete"
  | "sand"
  | "wood"
  | "metal"
  | "leaf"
  | "fabric"
  | "skin"
  | "water"
  | "hair"
  | "logo"; // the Kiosco script: flat, with no pen hatching

export const KIND: Record<Surface, number> = {
  none: 0,
  plaster: 1,
  stucco: 2,
  tile: 3,
  asphalt: 4,
  concrete: 5,
  sand: 6,
  wood: 7,
  metal: 8,
  leaf: 9,
  fabric: 10,
  skin: 11,
  water: 12,
  hair: 13,
  logo: 14,
};

// Shared clock for animated surfaces (water ripples); Scene advances it.
export const surfTime = { value: 0 };

// 256² tileable noise: R fine fbm, G coarse blotches, B speckle.
let noiseTex: THREE.DataTexture | null = null;
function noise(lite = false) {
  if (noiseTex) return noiseTex;
  // phones build a quarter of the texels (it's made on the main thread at load)
  const N = lite ? 128 : 256;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lattice = (p: number) => {
    const g = new Float32Array(p * p);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    return (x: number, y: number) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      const fx = x - xi, fy = y - yi;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const at = (a: number, b: number) =>
        g[(((b % p) + p) % p) * p + (((a % p) + p) % p)];
      const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx;
      const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
      return a + (b - a) * sy;
    };
  };
  const oct = [8, 16, 32, 64].map((p) => [p, lattice(p)] as const);
  const coarse = [4, 8].map((p) => [p, lattice(p)] as const);
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let f = 0, amp = 0.5, tot = 0;
      for (const [p, fn] of oct) {
        f += fn((x / N) * p, (y / N) * p) * amp;
        tot += amp;
        amp *= 0.55;
      }
      let c = 0;
      c += coarse[0][1]((x / N) * 4, (y / N) * 4) * 0.65;
      c += coarse[1][1]((x / N) * 8, (y / N) * 8) * 0.35;
      const i = (y * N + x) * 4;
      data[i] = (f / tot) * 255;
      data[i + 1] = c * 255;
      data[i + 2] = Math.pow(rnd(), 6) * 255;
      data[i + 3] = 255;
    }
  noiseTex = new THREE.DataTexture(data, N, N);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.generateMipmaps = true;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

const VERT_DECL = /* glsl */ `
varying vec3 vSWPos;
varying vec3 vSWNrm;
#ifdef SURF_ATTR
attribute vec3 aSurf;
varying vec3 vSurfA;
#endif
`;
const VERT_BODY = /* glsl */ `
{
  vec4 swp = vec4( transformed, 1.0 );
  vec3 swn = objectNormal;
  #ifdef USE_INSTANCING
    swp = instanceMatrix * swp;
    swn = mat3( instanceMatrix ) * swn;
  #endif
  swp = modelMatrix * swp;
  vSWPos = swp.xyz;
  vSWNrm = normalize( mat3( modelMatrix ) * swn );
  #ifdef SURF_ATTR
  vSurfA = aSurf;
  #endif
}
`;

const FRAG_DECL = /* glsl */ `
uniform sampler2D uSurfNoise;
uniform float uSurfTime;
uniform int uSurfKind;
uniform float uSurfNoSweep;
// The studio room and the whole front wall (house frame, metres; see palette.ts).
// The kiosco room is left out, so the sweep still tints Ocee behind the counter.
bool sweepBlocked( vec3 p ) {
  bool frontWall = p.z > 2.3 && p.z < 2.72 && abs( p.x ) < 3.53;
  bool studio = p.x > 0.05 && p.x < 3.53 && p.z > -2.5 && p.z < 2.72;
  return p.y < 3.39 && ( frontWall || studio );
}
uniform float uSurfBump;
varying vec3 vSWPos;
varying vec3 vSWNrm;
#ifdef SURF_ATTR
// merged batches: roughness, metalness and surface kind ride on each vertex,
// so pieces with different finishes still share one draw call
varying vec3 vSurfA;
#endif
float surfH;
float surfRough;
int surfK;
float surfCastSh;
float surfBumpFor( int k ) {
  #ifdef SURF_ATTR
  // same strengths as BUMP in surface.ts
  float b = k == 1 ? 0.25 : k == 2 ? 0.22 : k == 3 ? 0.9 : k == 4 ? 0.7 : k == 5 ? 0.5 : k == 6 ? 0.6 : k == 7 ? 0.5 : k == 8 ? 0.2 : k == 9 ? 0.1 : k == 10 ? 0.5 : k == 11 ? 0.15 : k == 12 ? 0.35 : 0.0;
  #else
  float b = 1.0;
  #endif
  if ( k > 2 && k < 7 ) b *= ${glNum(light.grit)}; // tiles, road, concrete, sand
  return b * uSurfBump;
}
#ifdef SURF_LITE
// phones: one lookup on the dominant axis instead of three
vec4 tri( float s ) {
  vec3 p = vSWPos * s;
  vec3 a = abs( vSWNrm );
  vec2 uv = a.y > max( a.x, a.z ) ? p.xz : ( a.x > a.z ? p.zy : p.xy );
  return texture2D( uSurfNoise, uv );
}
#else
vec4 tri( float s ) {
  vec3 w = pow( abs( vSWNrm ), vec3( 4.0 ) );
  w /= ( w.x + w.y + w.z );
  vec3 p = vSWPos * s;
  return texture2D( uSurfNoise, p.zy ) * w.x
       + texture2D( uSurfNoise, p.xz ) * w.y
       + texture2D( uSurfNoise, p.xy ) * w.z;
}
#endif
float hash2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
vec3 surfBump( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
  vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
  vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
  vec3 R1 = cross( vSigmaY, surf_norm );
  vec3 R2 = cross( surf_norm, vSigmaX );
  float fDet = dot( vSigmaX, R1 ) * faceDirection;
  vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
  // On a sliver of a surface there is no slope to measure. Normalizing nothing
  // gives not-a-number there, and the bloom spreads that one dot over the whole
  // picture: the last stop came out black at 2x pixels.
  vec3 bent = abs( fDet ) * surf_norm - vGrad;
  float len2 = dot( bent, bent );
  return len2 > 1e-12 && len2 < 1e12 ? bent * inversesqrt( len2 ) : surf_norm;
}
`;

// Runs after the base colour (vertex colours included) is known.
const FRAG_COLOR = /* glsl */ `
surfH = 0.0;
surfRough = 1.0;
#ifdef SURF_ATTR
surfK = int( vSurfA.z + 0.5 );
#else
surfK = uSurfKind;
#endif
{
  float tone = 1.0;
  if ( surfK == 1 ) {
    vec4 n = tri( 1.6 );
    tone = 1.0 + ( n.r - 0.5 ) * 0.10 + ( n.g - 0.5 ) * 0.08;
    surfH = n.r * 0.6;
    surfRough = 0.95 + n.g * 0.1;
  } else if ( surfK == 2 ) {
    vec4 n = tri( 2.2 );
    vec4 m = tri( 0.35 );
    tone = 1.0 + ( n.r - 0.5 ) * 0.14 + ( m.g - 0.5 ) * 0.16 - n.b * 0.10;
    surfH = n.r * 1.2 + n.b * 0.6;
    surfRough = 1.0 + ( m.g - 0.5 ) * 0.2;
  } else if ( surfK == 3 ) {
    vec2 q = vSWPos.xz / 0.5;
    vec2 id = floor( q );
    vec2 f = fract( q );
    float e = min( min( f.x, 1.0 - f.x ), min( f.y, 1.0 - f.y ) );
    #ifdef SURF_LITE
    float grout = 1.0 - smoothstep( 0.015, 0.04, e );
    #else
    // seen from afar a joint is thinner than a pixel: soften it to a pixel's
    // width, or it breaks into dashes that crawl
    float ew = max( length( vec2( dFdx( q.x ), dFdy( q.x ) ) ), length( vec2( dFdx( q.y ), dFdy( q.y ) ) ) );
    float grout = ( 1.0 - smoothstep( 0.015, 0.04 + ew, e ) ) * min( 1.0, 0.055 / ( 0.055 + ew ) );
    #endif
    grout *= smoothstep( 0.6, 0.9, abs( vSWNrm.y ) );
    vec4 n = tri( 1.2 );
    float h = hash2( id );
    tone = ( 1.0 + ( h - 0.5 ) * 0.07 + ( n.g - 0.5 ) * 0.08 ) * mix( 1.0, 0.72, grout );
    surfH = ( 1.0 - grout ) * 0.8 + n.r * 0.15;
    surfRough = mix( 0.45 + n.g * 0.25, 2.0, grout );
  } else if ( surfK == 4 ) {
    vec4 n = tri( 3.0 );
    vec4 m = tri( 0.2 );
    tone = 0.92 + ( n.r - 0.5 ) * 0.22 + n.b * 0.45 + ( m.g - 0.5 ) * 0.18;
    surfH = n.r * 1.5 + n.b;
    surfRough = 1.0;
  } else if ( surfK == 5 ) {
    vec4 n = tri( 1.4 );
    vec4 m = tri( 0.25 );
    tone = 1.0 + ( n.r - 0.5 ) * 0.14 + ( m.g - 0.5 ) * 0.14 - n.b * 0.12;
    surfH = n.r + n.b * 0.5;
    surfRough = 1.0;
  } else if ( surfK == 6 ) {
    // Moebius desert floor: inked wind-ripple crests and clustered pen
    // stipple, on a world-space cell grid (big enough to survive mipmaps)
    vec4 n = tri( 1.8 );
    vec4 m = tri( 0.14 );
    float wave = sin( vSWPos.x * 1.4 + vSWPos.z * 0.45 + m.g * 4.5 );
    float line = smoothstep( 0.88, 0.98, abs( wave ) ) * 0.11;
    float dots = step( 0.72, fract( sin( dot( floor( vSWPos.xz * 7.5 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) ) * smoothstep( 0.62, 0.78, m.g ) * 0.14;
    tone = 1.0 + ( n.r - 0.5 ) * 0.06 - line - dots;
    surfH = n.r * 0.7 + wave * 0.25;
    surfRough = 1.0;
  } else if ( surfK == 7 ) {
    vec3 w = abs( vSWNrm );
    vec2 uv = w.y > 0.5 ? vSWPos.xz : ( w.x > w.z ? vSWPos.zy : vSWPos.xy );
    // grain runs along the longer horizontal axis of a plank
    vec2 g = vec2( uv.x * 0.25, uv.y * 9.0 );
    float n1 = texture2D( uSurfNoise, g ).r;
    float n2 = texture2D( uSurfNoise, uv * 0.4 ).g;
    float rings = sin( ( uv.y * 30.0 + n2 * 9.0 ) ) * 0.5 + 0.5;
    tone = 0.9 + n1 * 0.16 + rings * 0.06;
    surfH = n1 * 0.8 + rings * 0.3;
    surfRough = 0.9 + n1 * 0.2;
  } else if ( surfK == 8 ) {
    vec3 w = abs( vSWNrm );
    vec2 uv = w.y > 0.5 ? vSWPos.xz : ( w.x > w.z ? vSWPos.zy : vSWPos.xy );
    float b = texture2D( uSurfNoise, vec2( uv.x * 0.3, uv.y * 24.0 ) ).r;
    vec4 m = tri( 0.6 );
    tone = 0.96 + b * 0.08;
    surfH = b * 0.3;
    surfRough = 0.75 + b * 0.35 + ( m.g - 0.5 ) * 0.4;
  } else if ( surfK == 9 ) {
    // B10: clean flat gouache foliage masses without blotchy per-leaf noise
    vec4 n = tri( 4.0 );
    tone = 0.96 + n.g * 0.08;
    surfH = n.r * 0.15;
    surfRough = 0.95;
  } else if ( surfK == 10 ) {
    vec4 n = tri( 14.0 );
    tone = 0.95 + n.r * 0.1;
    surfH = n.r;
    surfRough = 1.0;
  } else if ( surfK == 11 ) {
    vec4 n = tri( 18.0 );
    tone = 0.97 + n.r * 0.06 - n.b * 0.05;
    surfH = n.r * 0.4;
    surfRough = 0.95;
  } else if ( surfK == 12 ) {
    vec2 wp = vSWPos.xz;
    float tt = uSurfTime;
    vec4 a = texture2D( uSurfNoise, wp * 0.09 + vec2( tt * 0.012, tt * 0.007 ) );
    vec4 b = texture2D( uSurfNoise, wp * 0.21 - vec2( tt * 0.009, - tt * 0.014 ) );
    vec4 m = texture2D( uSurfNoise, wp * 0.015 );
    surfH = a.r + b.r * 0.6;
    tone = 0.85 + m.g * 0.3;
    surfRough = 1.0;
  }
  diffuseColor.rgb *= tone;
  // Moebius clear line: a whisper of plum-indigo ink where a surface turns
  // away from the camera. Upward-facing ground is left out, so the distant
  // floor doesn't darken at grazing angles. People (skin, fabric, hair) get
  // a slightly bolder rim so they match the architecture's ink weight.
  vec3 vDir = normalize( cameraPosition - vSWPos );
  float fresnel = 1.0 - max( dot( normalize( vSWNrm ), vDir ), 0.0 );
  bool isPerson = surfK == 10 || surfK == 11 || surfK == 13;
  bool isLeaf = surfK == 9;
  float rimW = isPerson ? 0.56 : isLeaf ? 0.54 : 0.34;
  float ink = smoothstep( isPerson || isLeaf ? 0.62 : 0.68, 0.90, fresnel ) * rimW * ( 1.0 - smoothstep( 0.65, 0.9, abs( vSWNrm.y ) ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.03, 0.02, 0.065 ), ink );
}
`;

// Trial (Ocee, Jan 2): three ways to shade the studio behind the door, in place
// of the big pen lines. ?shade=pen | pencil | soft opens one on a trial link.
const SHADE =
  typeof window !== "undefined" ? (/[?&]shade=(pen|pencil|soft)\b/.exec(window.location.search)?.[1] ?? "") : "";
// Shared by the three: where a surface point lies on its own plane, in metres,
// and how dark the room naturally is there (walls meeting, under the desk, near
// the floor), so the texture gathers where real shade would.
const STUDIO_COMMON = /* glsl */ `
      vec3 rn = abs( normalize( vSWNrm ) );
      vec2 rp = rn.y > max( rn.x, rn.z ) ? vSWPos.xz : ( rn.x > rn.z ? vSWPos.zy : vSWPos.xy );
      float corner = 0.0;
      if ( rn.x < 0.7 ) corner = max( corner, max( exp( - ( vSWPos.x - 0.15 ) * 2.6 ), exp( - ( 3.35 - vSWPos.x ) * 2.6 ) ) );
      if ( rn.y < 0.7 ) corner = max( corner, exp( - vSWPos.y * 3.2 ) );
      if ( rn.z < 0.7 ) corner = max( corner, exp( - ( vSWPos.z + 0.7 ) * 3.0 ) );
      float under = ( 1.0 - smoothstep( 0.55, 0.74, vSWPos.y ) ) * smoothstep( 0.75, 1.05, vSWPos.x ) * ( 1.0 - smoothstep( 2.0, 2.35, vSWPos.x ) ) * ( 1.0 - smoothstep( -0.1, 0.35, vSWPos.z ) );
      float dark = clamp( 0.3 + 0.55 * corner + 0.4 * under, 0.0, 1.0 ) * ( 1.0 - smoothstep( 0.05, 0.3, lum ) );
`;
const STUDIO_SHADE: Record<string, string> = {
  // fine nib: strokes about 8 mm apart, short, tapering, second set only in the dark
  pen: /* glsl */ `
      vec2 a1 = vec2( dot( rp, vec2( 0.809, 0.588 ) ), dot( rp, vec2( -0.588, 0.809 ) ) );
      vec2 a2 = vec2( dot( rp, vec2( 0.934, -0.358 ) ), dot( rp, vec2( 0.358, 0.934 ) ) );
      float wob = ( texture2D( uSurfNoise, rp * 0.7 ).g - 0.5 ) * 1.6;
      float q1 = a1.x * 125.0 + wob, q2 = a2.x * 125.0 - wob;
      float f1 = fwidth( a1.x ) * 125.0, f2 = fwidth( a2.x ) * 125.0;
      // each stroke starts, swells and ends on its own
      float r1 = hash2( vec2( floor( q1 ), 3.0 ) ), r2 = hash2( vec2( floor( q2 ), 9.0 ) );
      float s1 = smoothstep( 0.0, 0.35, 0.5 - abs( fract( a1.y * 5.0 + r1 * 7.0 ) - 0.5 ) );
      float s2 = smoothstep( 0.0, 0.35, 0.5 - abs( fract( a2.y * 5.0 + r2 * 7.0 ) - 0.5 ) );
      float w1 = 0.17 * s1, w2 = 0.15 * s2;
      float l1 = ( 1.0 - smoothstep( w1 - f1 * 0.7, w1 + f1 * 0.7, abs( fract( q1 ) - 0.5 ) ) ) * s1;
      float l2 = ( 1.0 - smoothstep( w2 - f2 * 0.7, w2 + f2 * 0.7, abs( fract( q2 ) - 0.5 ) ) ) * s2;
      // too far or too slanted to draw: their average tone instead
      l1 = mix( l1, 0.2, smoothstep( 0.35, 0.7, f1 ) );
      l2 = mix( l2, 0.2, smoothstep( 0.35, 0.7, f2 ) );
      float amt = l1 * ( 0.1 + 0.3 * dark ) + l2 * smoothstep( 0.45, 0.95, dark ) * 0.2;
`,
  // pencil: no separate lines, a slanted graphite grain
  pencil: /* glsl */ `
      vec2 a1 = vec2( dot( rp, vec2( 0.809, 0.588 ) ), dot( rp, vec2( -0.588, 0.809 ) ) );
      float g1 = texture2D( uSurfNoise, vec2( a1.x * 21.0, a1.y * 3.2 ) ).r;
      float g2 = texture2D( uSurfNoise, vec2( a1.x * 13.0 + 0.37, a1.y * 1.9 + 0.61 ) ).r;
      float tooth = texture2D( uSurfNoise, rp * 11.0 ).r;
      float patchy = texture2D( uSurfNoise, rp * 0.45 ).g;
      float gr = smoothstep( 0.3, 0.72, g1 * 0.42 + g2 * 0.28 + tooth * 0.3 );
      float amt = ( 0.06 + gr * 0.62 ) * dark * ( 0.75 + 0.5 * patchy );
`,
  // no strokes: shade that deepens into the corners, on faintly uneven plaster
  soft: /* glsl */ `
      float mott = texture2D( uSurfNoise, rp * 0.5 ).g - 0.5;
      float tooth = texture2D( uSurfNoise, rp * 2.6 ).r - 0.5;
      float amt = clamp( ( dark - 0.22 ) * 0.78 + mott * 0.1 + tooth * 0.12 * ( 0.4 + dark ), 0.0, 0.6 );
`,
};
const studioShade = STUDIO_SHADE[SHADE]
  ? /* glsl */ `
    if ( vSWPos.x > 0.1 && vSWPos.x < 3.4 && vSWPos.y < 3.39 && vSWPos.z > -0.8 &&
         // ...up to the front wall, and the sides of the doorway seen past it
         vSWPos.z < ( abs( vSWNrm.x ) > 0.7 && vSWPos.x < 1.8 ? ${glNum(FRONT + 0.25)} : ${glNum(FRONT - 0.02)} ) ) {
${STUDIO_COMMON}${STUDIO_SHADE[SHADE]}
      reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, vec3( 0.03, 0.02, 0.065 ), clamp( amt, 0.0, 0.6 ) );
      hFade = 0.0; // the big lines stay outside
    }`
  : "";

// Gouache light: the direct sun snaps to three flat value steps and the
// shade side is cooled toward lavender, as in Moebius's flat colour planes. Measured on the light reaching the surface (not its colour),
// so dark paint isn't mistaken for shadow. On desktop, the deepest shade
// within a few metres also gets a whisper of world-anchored pen hatching.
const FRAG_TOON = /* glsl */ `
{
  vec3 lw = vec3( 0.299, 0.587, 0.114 );
  float lum = dot( reflectedLight.directDiffuse, lw ) / max( dot( diffuseColor.rgb, lw ), 0.02 );
  // Cel ramp: the light on a surface snaps to flat tones (shade, half-light,
  // full light; at night a faint moon tone and two for the lamps, see daylight.ts) with crisp, anti-aliased edges, the way a
  // colourist lays flat gouache planes. Water keeps its soft shading.
  if ( surfK != 12 ) {
    float e = fwidth( lum ) * 1.5 + 0.01;
    vec3 st = ${glVec(light.steps)};
    vec3 se = max( min( vec3( e ), st * 0.6 ), st * ${glNum(light.soft)} );
    float target = dot( smoothstep( st - se, st + se, vec3( lum ) ), ${glVec(light.tones)} );
    reflectedLight.directDiffuse *= target / max( lum, 0.02 );
    // flat highlights instead of a plastic sheen: specular becomes a
    // sharp-edged dab where it is strongest, and nothing elsewhere
    float sp = dot( reflectedLight.directSpecular, lw );
    float spe = fwidth( sp ) + 0.01;
    reflectedLight.directSpecular *= smoothstep( 0.35 - spe, 0.35 + spe, sp ) * 0.6;
    reflectedLight.indirectSpecular *= 0.55;
  }
  // shade is cooled toward lavender and lit planes warmed a touch, so the
  // shadow side reads as a different colour, not just a darker one
  float inShade = 1.0 - smoothstep( 0.05, 0.26, lum );
  reflectedLight.indirectDiffuse *= mix( vec3( 1.03, 1.0, 0.95 ), ${glVec(light.cool)}, inShade );
  // B5: cast shadows become flat pastel lavender with a thin plum ink contour
  // along their edge (ground, walls, awnings, pergola)
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if ( receiveShadow && surfK != 12 ) {
    vec3 sunDirW = normalize( ${glVec(light.sun)} );
    float sunFace = smoothstep( 0.12, 0.32, dot( normalize( vSWNrm ), sunDirW ) );
    vec3 sc = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
    float inBox = step( 0.01, sc.x ) * step( sc.x, 0.99 ) * step( 0.01, sc.y ) * step( sc.y, 0.99 ) * step( sc.z, 0.999 );
    if ( sunFace * inBox > 0.01 ) {
      // reuse the sun shadow already sampled in lights_fragment_begin (zero extra fetches)
      float castSh = surfCastSh;
      float shW = fwidth( castSh ) * 1.2 + 0.04;
      // leave surfaces lit by indoor point lights (kiosco room, studio lamp) warm
      float unlit = 1.0 - smoothstep( ${light.unlit.map(glNum).join(", ")}, lum );
      float inCast = ( 1.0 - smoothstep( 0.46 - shW, 0.46 + shW, castSh ) ) * sunFace * inBox * unlit;
      // flatten cast shadows into a cool lavender gouache wash instead of dark grey
      reflectedLight.directDiffuse *= ( 1.0 - inCast * 0.85 );
      float baseLum = dot( diffuseColor.rgb, lw );
      vec3 lavShadow = ${glVec(light.cast)} * ( 0.22 + 0.78 * baseLum );
      reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, lavShadow, inCast * 0.72 );
      // thin plum ink line along the cast-shadow boundary, fading in the distance
      float camDSh = length( cameraPosition - vSWPos );
      float shFade = 1.0 - smoothstep( 15.0, 32.0, camDSh );
      float shEdge = smoothstep( 0.22, 0.48, castSh ) * ( 1.0 - smoothstep( 0.48, 0.74, castSh ) ) * sunFace * inBox * unlit * shFade;
      float inkMix = shEdge * 0.72;
      reflectedLight.directDiffuse *= ( 1.0 - inkMix );
      reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, vec3( 0.025, 0.015, 0.052 ), inkMix );
    }
  }
  #endif
  // B6: visible two-direction pen cross-hatching in shade (desktop and phones):
  // fine parallel nib strokes in shade, asymmetric cross-hatch only in deepest shade.
  if ( surfK != 12 && surfK != 11 && surfK != 13 && surfK != 14 ) {
    float camD = length( cameraPosition - vSWPos );
    float hFade = 1.0 - smoothstep( 9.0, 20.0, camD );${studioShade}
    if ( hFade > 0.01 ) {
      float hp1 = ( vSWPos.x * 0.9 + vSWPos.y * 0.65 - vSWPos.z * 0.8 ) * 22.0;
      float hw1 = fwidth( hp1 );
      float hl1 = smoothstep( 0.84 - hw1, 0.84 + hw1, abs( fract( hp1 ) - 0.5 ) * 2.0 ) * ( 1.0 - smoothstep( 0.35, 0.72, hw1 ) );
      float hp2 = ( vSWPos.x * 0.55 - vSWPos.y * 1.05 + vSWPos.z * 0.75 ) * 22.0;
      float hw2 = fwidth( hp2 );
      float hl2 = smoothstep( 0.86 - hw2, 0.86 + hw2, abs( fract( hp2 ) - 0.5 ) * 2.0 ) * ( 1.0 - smoothstep( 0.35, 0.72, hw2 ) );
      // subtle hand-inked pressure variation so lines don't feel machine-ruled
      float press = 0.75 + 0.25 * sin( vSWPos.x * 7.0 + vSWPos.y * 5.0 + vSWPos.z * 6.0 );
      float indLum = dot( reflectedLight.indirectDiffuse, lw );
      float shade1 = 1.0 - smoothstep( 0.04, 0.16, lum );
      float shade2 = ( 1.0 - smoothstep( 0.0, 0.045, lum ) ) * ( 1.0 - smoothstep( 0.06, 0.24, indLum ) );
      float darkBoost = 1.0 + ( 1.0 - smoothstep( 0.03, 0.22, indLum ) ) * 0.5;
      float inkMask = clamp( max( hl1 * shade1 * 0.26, hl2 * shade2 * 0.38 ) * darkBoost * press * hFade, 0.0, 0.48 );
      reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, vec3( 0.03, 0.02, 0.065 ), inkMask );
    }
  }
}
`;

// The kiosco's lamps after dark (daylight.ts), added to the sun
// before the ramp above flattens it. Same falloff as a three.js point light,
// without the shine. Nothing at all by day.
const LAMP_FN = lampCode
  ? /* glsl */ `
vec3 lamp( vec3 at, vec3 color, float reach, vec3 n ) {
  vec3 d = at - vSWPos;
  float d2 = max( dot( d, d ), 0.01 );
  float w = d2 / ( reach * reach );
  float f = clamp( 1.0 - w * w, 0.0, 1.0 );
  return color * ( max( dot( n, d ) * inversesqrt( d2 ), 0.0 ) * f * f / d2 );
}
// what a lampshade lets out
float shade( vec3 at, vec3 aim, float none, float full ) {
  return smoothstep( none, full, dot( normalize( vSWPos - at ), aim ) );
}
// the ceiling lamp reaches the street only through the kiosco's window
float throughWindow( vec3 at ) {
  if ( vSWPos.z < 2.5 ) return 1.0;
  vec2 q = mix( at.xy, vSWPos.xy, ( 2.5 - at.z ) / ( vSWPos.z - at.z ) );
  float s = 0.03 + 0.12 * ( vSWPos.z - 2.5 );
  vec2 low = smoothstep( vec2( -2.75, 0.97 ) - s, vec2( -2.75, 0.97 ) + s, q );
  vec2 high = 1.0 - smoothstep( vec2( -0.45, 2.4 ) - s, vec2( -0.45, 2.4 ) + s, q );
  return low.x * low.y * high.x * high.y;
}
// the studio behind the door has walls: only its own lamp lights it
bool inStudio( vec3 p ) {
  return p.x > 0.05 && p.x < 3.4 && p.z > -0.8 && p.z < 2.4 && p.y < 3.39;
}
`
  : "";
const FRAG_LAMPS = lampCode
  ? `
{
  vec3 lampN = normalize( vSWNrm ) * ( gl_FrontFacing ? 1.0 : -1.0 );
  vec3 lampSum = vec3( 0.0 );${lampCode}
  reflectedLight.directDiffuse += lampSum * diffuseColor.rgb;
}
`
  : "";

// Printed and see-through pieces (the sign, the tees, eyes) keep their own plain
// shading, so all they get is the lamplight.
function lampsOnly(m: THREE.Material) {
  if (!lampCode || m.userData.lampLit) return;
  m.userData.lampLit = true;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\n" + VERT_DECL)
      .replace("#include <project_vertex>", "#include <project_vertex>\n" + VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSWPos;\nvarying vec3 vSWNrm;\n" + LAMP_FN)
      .replace(
        "#include <lights_fragment_end>",
        // no ramp here to hold the light back, so it levels off by itself
        "#include <lights_fragment_end>\n" + FRAG_LAMPS.replace("lampSum * diffuseColor", "lampSum * 0.75 / ( 1.0 + 1.6 * lampSum.r ) * diffuseColor"),
      );
  };
  m.customProgramCacheKey = () => "lamps";
  m.needsUpdate = true;
}

const FRAG_ROUGH = /* glsl */ `
#ifdef SURF_ATTR
roughnessFactor = vSurfA.x;
#endif
roughnessFactor = clamp( roughnessFactor * surfRough, 0.04, 1.0 );
`;

const FRAG_METAL = /* glsl */ `
#ifdef SURF_ATTR
metalnessFactor = vSurfA.y;
#endif
#ifdef SURF_LITE
// phones have no reflections to show, so metal is painted as a satin colour
metalnessFactor = min( metalnessFactor, 0.2 );
#endif
`;

const FRAG_NORMAL = /* glsl */ `
{
  float bumpy = surfBumpFor( surfK );
  #ifndef SURF_LITE
  // grain finer than a pixel can't be drawn, only flicker as blocks of light
  // and dark while the camera drifts: it flattens out with distance
  // (steps of the surface per pixel, in metres)
  bumpy *= 1.0 - smoothstep( 0.004, 0.012, max( length( dFdx( vSWPos ) ), length( dFdy( vSWPos ) ) ) );
  #endif
  normal = surfBump( - vViewPosition, normal, vec2( dFdx( surfH ), dFdy( surfH ) ) * bumpy, faceDirection );
}
`;

// One broken pixel (not a number, or endless) is enough for the bloom to turn
// the whole picture black. Where the light can't be worked out, it gets a dot of
// ink instead.
const FRAG_SAFE = /* glsl */ `
if ( ! ( abs( gl_FragColor.r ) + abs( gl_FragColor.g ) + abs( gl_FragColor.b ) < 1000.0 ) ) gl_FragColor.rgb = vec3( 0.03, 0.02, 0.065 );
`;

const BUMP: Record<Surface, number> = {
  none: 0,
  plaster: 0.25,
  stucco: 0.22, // light rakes the walls now: rougher plaster speckled where shade begins
  tile: 0.9,
  asphalt: 0.7,
  concrete: 0.5,
  sand: 0.6,
  wood: 0.5,
  metal: 0.2,
  leaf: 0.1,
  fabric: 0.5,
  skin: 0.15,
  water: 0.35,
  hair: 0,
  logo: 0,
};

// Capture the sun's cast-shadow factor from Three.js's existing shadow fetch
// so B5 never calls getShadow() twice (keeps compile time and phone cost low).
const LIGHTS_BEGIN =
  "surfCastSh = 1.0;\nfloat sunSh = 1.0;\n" +
  THREE.ShaderChunk.lights_fragment_begin.replace(
    "directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;",
    "float _dSh = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\tdirectLight.color *= _dSh;\n\t\tif ( UNROLLED_LOOP_INDEX == 0 ) surfCastSh = _dSh;",
  )
  .replace(
    "directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;",
    "float _sh = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\tdirectLight.color *= _sh;\n\t\tif ( UNROLLED_LOOP_INDEX == 0 ) sunSh = _sh;",
  )
  // The murals sit out the travelling sun sweep (Ocee, Dec 21). It swings round
  // to their wall mid-move, and the flat light steps below turned that into a
  // pale flash. SunSweep is the last directional light in Scene.tsx.
  // The studio and the front wall sit it out too: the sweep has no shadow, so it
  // came through the roof and grew a pale disc around the lamp's light.
  .replace(
    "getDirectionalLightInfo( directionalLight, directLight );",
    "getDirectionalLightInfo( directionalLight, directLight );\n\t\tif ( UNROLLED_LOOP_INDEX == NUM_DIR_LIGHTS - 1 && ( uSurfNoSweep > 0.5 || sweepBlocked( vSWPos ) ) ) directLight.color = vec3( 0.0 );\n\t\tif ( UNROLLED_LOOP_INDEX == NUM_DIR_LIGHTS - 1 ) directLight.color *= sunSh;",
  );

// Patches a material in place. Safe to call more than once.
export function applySurface(
  mat: THREE.Material,
  kind: Surface,
  lite = false,
) {
  const m = mat as THREE.MeshStandardMaterial & { userData: { surfDone?: string; noSweep?: boolean } };
  if (kind === "none") return lampsOnly(m);
  if (m.userData.surfDone === kind) return;
  m.userData.surfDone = kind;
  m.userData.surface = kind;
  // stucco stays matte
  if (kind === "stucco" && m.roughness < 0.92) m.roughness = 0.92;
  const k = KIND[kind];
  const attr = !!m.userData.surfAttr;
  // with per-vertex kinds the uniform is just the phone/desktop scale
  const bump = attr ? (lite ? 0.6 : 1) : lite ? BUMP[kind] * 0.6 : BUMP[kind];
  m.onBeforeCompile = (s) => {
    s.uniforms.uSurfNoise = { value: noise(lite) };
    s.uniforms.uSurfTime = surfTime;
    s.uniforms.uSurfKind = { value: k };
    s.uniforms.uSurfNoSweep = { value: m.userData.noSweep ? 1 : 0 };
    if (lite) s.defines = { ...(s.defines || {}), SURF_LITE: "" };
    if (attr) s.defines = { ...(s.defines || {}), SURF_ATTR: "" };
    s.uniforms.uSurfBump = { value: bump };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\n" + VERT_DECL)
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n" + VERT_BODY,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FRAG_DECL + LAMP_FN)
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n" + FRAG_COLOR,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\n" + FRAG_ROUGH,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "#include <metalnessmap_fragment>\n" + FRAG_METAL,
      )
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\n" + FRAG_NORMAL,
      )
      .replace("#include <lights_fragment_begin>", LIGHTS_BEGIN)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + FRAG_LAMPS + FRAG_TOON)
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n" + FRAG_SAFE);
  };
  // One shader program for every surface kind (the kind is a uniform), so
  // the extra detail doesn't multiply shader compiles at load.
  m.customProgramCacheKey = () => (lite ? "surf-lite" : "surf") + (attr ? "-attr" : "");
  m.needsUpdate = true;
}

// Picks a surface for materials nobody tagged.
const STUCCO = new Set(
  ["#ffd6cc", "#ffb4a2", "#ffc8b4", "#ffcab0", "#f7c6b5", "#fff6ec", "#ffe5d9"].map(
    (c) => new THREE.Color(c).getHex(),
  ),
);
export function guessSurface(m: THREE.MeshStandardMaterial): Surface {
  if (m.userData.surface) return m.userData.surface as Surface;
  if (m.map) return (m.map.userData.surface as Surface) ?? "none";
  if (m.transparent || m.type === "MeshBasicMaterial") return "none";
  if (m.metalness >= 0.5) return "metal";
  if (STUCCO.has(m.color.getHex())) return "stucco";
  return "plaster";
}

// Patches every standard material under `root` that isn't patched yet.
export function surfaceAll(root: THREE.Object3D, lite: boolean) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const sm = mat as THREE.MeshStandardMaterial;
      if (!sm.isMeshStandardMaterial || sm.userData.surfDone) continue;
      applySurface(sm, guessSurface(sm), lite);
    }
  });
}

// B9: flattens a photographic avatar texture into clean Moebius gouache fills
// once at load time (preserving GLTF flipY and hair alpha cutout).
function flattenAvatarTexture(
  orig: THREE.Texture,
  mode: "head" | "body" | "clothes" | "hair",
  lite: boolean,
): THREE.Texture {
  const img = orig.image as (CanvasImageSource & { width?: number; height?: number }) | undefined;
  const sw = img?.width ?? 0;
  const sh = img?.height ?? 0;
  if (!img || !sw || !sh) return orig;
  const maxDim = lite ? 256 : 512;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(8, Math.round(sw * scale));
  const h = Math.max(8, Math.round(sh * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h);
  const src = id.data;
  const tmp = new Uint8ClampedArray(src.length);

  // light box smooth removes photo noise/pores while keeping seams & features
  const rad = mode === "head" ? 1 : 2;
  const steps = mode === "head" ? 5 : mode === "hair" ? 2 : 3;
  const stepScale = mode === "hair" ? 0.92 : 1.04;
  const stepBias = mode === "body" || mode === "head" ? 0.04 : 0;
  const sat = mode === "clothes" ? 1.18 : mode === "hair" ? 0.85 : 1.08;
  const isHairMode = mode === "hair";
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let r = 0, gr = 0, b = 0, cnt = 0;
      const x0 = x > rad ? x - rad : 0;
      const x1 = x + rad < w ? x + rad : w - 1;
      for (let k = x0; k <= x1; k++) {
        const j = (row + k) << 2;
        if (src[j + 3] < 20) continue;
        r += src[j]; gr += src[j + 1]; b += src[j + 2]; cnt++;
      }
      const i = (row + x) << 2;
      if (cnt > 0) {
        const inv = 1 / cnt;
        tmp[i] = r * inv; tmp[i + 1] = gr * inv; tmp[i + 2] = b * inv;
      } else {
        tmp[i] = src[i]; tmp[i + 1] = src[i + 1]; tmp[i + 2] = src[i + 2];
      }
      tmp[i + 3] = src[i + 3];
    }
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const y0 = y > rad ? y - rad : 0;
    const y1 = y + rad < h ? y + rad : h - 1;
    for (let x = 0; x < w; x++) {
      let r = 0, gr = 0, b = 0, cnt = 0;
      for (let k = y0; k <= y1; k++) {
        const j = (k * w + x) << 2;
        if (tmp[j + 3] < 20) continue;
        r += tmp[j]; gr += tmp[j + 1]; b += tmp[j + 2]; cnt++;
      }
      const i = (row + x) << 2;
      const a = src[i + 3];
      let rr = cnt > 0 ? r / cnt : src[i];
      let gg = cnt > 0 ? gr / cnt : src[i + 1];
      let bb = cnt > 0 ? b / cnt : src[i + 2];

      // quantize value into crisp flat gouache steps, keeping hue vibrant
      const lum = (0.299 * rr + 0.587 * gg + 0.114 * bb) * (1 / 255);
      const qLum = Math.min(1, (Math.round(lum * steps) / steps) * stepScale + stepBias);
      if (lum > 0.02) {
        const gain = qLum / lum;
        rr = rr * gain > 255 ? 255 : rr * gain;
        gg = gg * gain > 255 ? 255 : gg * gain;
        bb = bb * gain > 255 ? 255 : bb * gain;
      }

      // modest saturation lift so flattened fills stay lively like Moebius inks
      const avg = 0.299 * rr + 0.587 * gg + 0.114 * bb;
      rr = avg + (rr - avg) * sat;
      gg = avg + (gg - avg) * sat;
      bb = avg + (bb - avg) * sat;
      rr = rr < 0 ? 0 : rr > 255 ? 255 : rr;
      gg = gg < 0 ? 0 : gg > 255 ? 255 : gg;
      bb = bb < 0 ? 0 : bb > 255 ? 255 : bb;

      // hair cards: tint near the alpha cutout edge with plum ink so cards read outlined
      if (isHairMode && a >= 90 && a < 215) {
        rr = rr * 0.35 + 25.35;
        gg = gg * 0.35 + 18.85;
        bb = bb * 0.35 + 37.7;
      }

      src[i] = rr;
      src[i + 1] = gg;
      src[i + 2] = bb;
      src[i + 3] = a;
    }
  }
  g.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = orig.flipY;
  tex.wrapS = orig.wrapS;
  tex.wrapT = orig.wrapT;
  tex.repeat.copy(orig.repeat);
  tex.offset.copy(orig.offset);
  tex.anisotropy = lite ? 2 : 4;
  tex.needsUpdate = true;
  orig.dispose();
  return tex;
}

// The avatar models come with their own textures, so nothing would guess a
// surface for them: skin, clothes and hair are flattened into gouache fills
// and tagged by material name so they share the world's shading and outlines.
export function tagAvatarSurfaces(root: THREE.Object3D, lite: boolean) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material as THREE.MeshStandardMaterial;
    if (!m?.isMeshStandardMaterial) return;
    const n = m.name;
    const isClothes = /^outfit_/.test(n);
    const isHair = n === "haircut" || /hair/i.test(n);
    const isHead = n === "AvatarHead";
    const isBody = n === "AvatarBody";
    const kind: Surface = isClothes ? "fabric" : isHair ? "hair" : isHead || isBody ? "skin" : "none";
    if (kind === "none") {
      m.userData.surfDone = "none"; // leave eyes and lashes crisp
      lampsOnly(m);
      return;
    }
    if (m.map && !m.userData.flattened) {
      m.userData.flattened = true;
      const mode = isHead ? "head" : isBody ? "body" : isHair ? "hair" : "clothes";
      m.map = flattenAvatarTexture(m.map, mode, lite);
    }
    // matte gouache finish on skin, clothes and hair (hair gets a flat white highlight in FRAG_TOON)
    m.roughness = Math.max(m.roughness, kind === "fabric" ? 0.9 : 0.78);
    m.metalness = 0;
    applySurface(m, kind, lite);
  });
}
