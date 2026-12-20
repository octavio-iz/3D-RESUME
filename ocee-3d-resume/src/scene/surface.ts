import * as THREE from "three";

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
  | "water";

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
  float b = k == 1 ? 0.25 : k == 2 ? 0.75 : k == 3 ? 0.9 : k == 4 ? 0.7 : k == 5 ? 0.5 : k == 6 ? 0.6 : k == 7 ? 0.5 : k == 8 ? 0.2 : k == 9 ? 0.5 : k == 10 ? 0.5 : k == 11 ? 0.15 : k == 12 ? 0.35 : 0.0;
  return b * uSurfBump;
  #else
  return uSurfBump;
  #endif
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
  return normalize( abs( fDet ) * surf_norm - vGrad );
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
    float grout = 1.0 - smoothstep( 0.015, 0.04, e );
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
    vec4 n = tri( 6.0 );
    tone = 0.88 + n.g * 0.24 + ( n.r - 0.5 ) * 0.1;
    surfH = n.r * 0.8;
    surfRough = 0.9;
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
  // floor doesn't darken at grazing angles.
  vec3 vDir = normalize( cameraPosition - vSWPos );
  float fresnel = 1.0 - max( dot( normalize( vSWNrm ), vDir ), 0.0 );
  float ink = smoothstep( 0.68, 0.92, fresnel ) * 0.34 * ( 1.0 - smoothstep( 0.65, 0.9, abs( vSWNrm.y ) ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.11, 0.24 ), ink );
}
`;

// Gouache light: the direct sun snaps to three flat value steps and the
// shade side is cooled toward lavender, as in Moebius's flat colour planes. Measured on the light reaching the surface (not its colour),
// so dark paint isn't mistaken for shadow. On desktop, the deepest shade
// within a few metres also gets a whisper of world-anchored pen hatching.
const FRAG_TOON = /* glsl */ `
{
  vec3 lw = vec3( 0.299, 0.587, 0.114 );
  float lum = dot( reflectedLight.directDiffuse, lw ) / max( dot( diffuseColor.rgb, lw ), 0.02 );
  // Cel ramp: the sunlight on a surface snaps to three flat tones (shade,
  // half-light, full light) with crisp, anti-aliased edges, the way a
  // colourist lays flat gouache planes. Water keeps its soft shading.
  if ( surfK != 12 ) {
    float e = fwidth( lum ) * 1.5 + 0.01;
    float tone = smoothstep( 0.12 - e, 0.12 + e, lum ) * 0.5 + smoothstep( 0.46 - e, 0.46 + e, lum ) * 0.5;
    float target = tone * 0.82;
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
  reflectedLight.indirectDiffuse *= mix( vec3( 1.03, 1.0, 0.95 ), vec3( 0.8, 0.78, 1.2 ), inShade );
  // B5: cast shadows become flat pastel lavender with a thin plum ink contour
  // along their edge (ground, walls, awnings, pergola)
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if ( receiveShadow && surfK != 12 ) {
    vec3 sunDirW = normalize( vec3( 4.5, 19.5, 5.5 ) );
    float sunFace = smoothstep( 0.12, 0.32, dot( normalize( vSWNrm ), sunDirW ) );
    vec3 sc = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
    float inBox = step( 0.01, sc.x ) * step( sc.x, 0.99 ) * step( 0.01, sc.y ) * step( sc.y, 0.99 ) * step( sc.z, 0.999 );
    if ( sunFace * inBox > 0.01 ) {
      // reuse the sun shadow already sampled in lights_fragment_begin (zero extra fetches)
      float castSh = surfCastSh;
      float shW = fwidth( castSh ) * 1.2 + 0.04;
      // leave surfaces lit by indoor point lights (kiosco room, studio lamp) warm
      float unlit = 1.0 - smoothstep( 0.14, 0.32, lum );
      float inCast = ( 1.0 - smoothstep( 0.46 - shW, 0.46 + shW, castSh ) ) * sunFace * inBox * unlit;
      // flatten cast shadows into a cool lavender gouache wash instead of dark grey
      reflectedLight.directDiffuse *= ( 1.0 - inCast * 0.85 );
      float baseLum = dot( diffuseColor.rgb, lw );
      vec3 lavShadow = vec3( 0.30, 0.25, 0.56 ) * ( 0.22 + 0.78 * baseLum );
      reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, lavShadow, inCast * 0.72 );
      // thin plum ink line along the cast-shadow boundary, fading in the distance
      float camDSh = length( cameraPosition - vSWPos );
      float shFade = 1.0 - smoothstep( 15.0, 32.0, camDSh );
      float shEdge = smoothstep( 0.22, 0.48, castSh ) * ( 1.0 - smoothstep( 0.48, 0.74, castSh ) ) * sunFace * inBox * shFade;
      float inkMix = shEdge * 0.72;
      reflectedLight.directDiffuse *= ( 1.0 - inkMix );
      reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, vec3( 0.025, 0.015, 0.052 ), inkMix );
    }
  }
  #endif
  // B6: visible two-direction pen cross-hatching in shade (desktop and phones):
  // fine parallel nib strokes in shade, asymmetric cross-hatch only in deepest shade.
  if ( surfK != 12 && surfK != 11 ) {
    float camD = length( cameraPosition - vSWPos );
    float hFade = 1.0 - smoothstep( 9.0, 20.0, camD );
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
normal = surfBump( - vViewPosition, normal, vec2( dFdx( surfH ), dFdy( surfH ) ) * surfBumpFor( surfK ), faceDirection );
`;

// B8: stepped pastel distance haze (lilac -> periwinkle -> aqua -> mint), so
// the swamp, palms, cypress hammocks and far shore read as layered cut-outs.
const FRAG_FOG = /* glsl */ `
#ifdef USE_FOG
{
  float fd = vFogDepth;
  float fe = max( fwidth( fd ) * 1.5, 0.9 );
  float b1 = smoothstep( 23.0 - fe, 23.0 + fe, fd );
  float b2 = smoothstep( 33.0 - fe, 33.0 + fe, fd );
  float b3 = smoothstep( 44.0 - fe, 44.0 + fe, fd );
  float b4 = smoothstep( 56.0 - fe, 56.0 + fe, fd );
  // linear pastel haze bands: lilac -> powder blue -> aqua -> horizon mint
  vec3 h1 = vec3( 0.69, 0.62, 0.87 );
  vec3 h2 = vec3( 0.60, 0.74, 0.91 );
  vec3 h3 = vec3( 0.59, 0.84, 0.82 );
  vec3 h4 = vec3( 0.70, 0.87, 0.83 );
  vec3 hCol = mix( h1, h2, b2 );
  hCol = mix( hCol, h3, b3 );
  hCol = mix( hCol, h4, b4 );
  float hAmt = b1 * 0.22 + b2 * 0.26 + b3 * 0.26 + b4 * 0.22;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, hCol, hAmt );
}
#endif
`;

const BUMP: Record<Surface, number> = {
  none: 0,
  plaster: 0.25,
  stucco: 0.75,
  tile: 0.9,
  asphalt: 0.7,
  concrete: 0.5,
  sand: 0.6,
  wood: 0.5,
  metal: 0.2,
  leaf: 0.5,
  fabric: 0.5,
  skin: 0.15,
  water: 0.35,
};

// Capture the sun's cast-shadow factor from Three.js's existing shadow fetch
// so B5 never calls getShadow() twice (keeps compile time and phone cost low).
const LIGHTS_BEGIN =
  "surfCastSh = 1.0;\n" +
  THREE.ShaderChunk.lights_fragment_begin.replace(
    "directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;",
    "float _dSh = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\tdirectLight.color *= _dSh;\n\t\tif ( UNROLLED_LOOP_INDEX == 0 ) surfCastSh = _dSh;",
  );

// Patches a material in place. Safe to call more than once.
export function applySurface(
  mat: THREE.Material,
  kind: Surface,
  lite = false,
) {
  const m = mat as THREE.MeshStandardMaterial & { userData: { surfDone?: string } };
  if (kind === "none" || m.userData.surfDone === kind) return;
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
      .replace("#include <common>", "#include <common>\n" + FRAG_DECL)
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
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + FRAG_TOON)
      .replace("#include <fog_fragment>", FRAG_FOG);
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

// The avatar models come with their own textures, so nothing would guess a
// surface for them: skin and clothes are tagged by material name instead.
export function tagAvatarSurfaces(root: THREE.Object3D, lite: boolean) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material as THREE.MeshStandardMaterial;
    if (!m?.isMeshStandardMaterial) return;
    const n = m.name;
    const kind: Surface = /^outfit_/.test(n) ? "fabric" : n === "AvatarBody" || n === "AvatarHead" ? "skin" : "none";
    if (kind === "none") {
      m.userData.surfDone = "none"; // leave eyes, teeth and hair as they are
      return;
    }
    // matte, like gouache: no plastic sheen on skin or clothes
    m.roughness = Math.max(m.roughness, kind === "fabric" ? 0.88 : 0.72);
    applySurface(m, kind, lite);
  });
}
