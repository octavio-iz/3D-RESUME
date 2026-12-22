import{r as u,j as i}from"./react-BGQkUaTG.js";import{E as L,a as C,b as y,B as p,c as T,S as R,D as A,d as D,C as N,V as P}from"./fx-CFZQaFNS.js";import{s as Z,F as k,c as w}from"./SceneCanvas-CldS1OXS.js";import{aD as l,m,e as F,at as z,ab as g,bd as B,f as I,U,G as b,p as O,d as G}from"./three-BVbrIJPd.js";import{u as S,a as V}from"./r3f-XLI2Uv51.js";import"./preload-C1FmrZbK.js";import"./index-C_j91PM8.js";const H=`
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
  float i0 = 1.0 / max( z, 1e-3 );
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
`;class W extends C{constructor(e,a,o){super("LigneClaireEffect",H,{blendFunction:p.NORMAL,attributes:y.DEPTH,uniforms:new Map([["uInk",new l(new m(a))],["uStrength",new l(e)],["uFade",new l(new F(...o))],["uNormals",new l(null)],["uHasNormals",new l(0)]])})}}const _=u.forwardRef(function({strength:e=.72,color:a="#271d3a",fade:o=[26,62]},f){const c=u.useMemo(()=>new W(e,a,o),[e,a,o[0],o[1]]),{normalPass:r}=u.useContext(L);return u.useEffect(()=>{const s=(r==null?void 0:r.texture)??null;c.uniforms.get("uNormals").value=s,c.uniforms.get("uHasNormals").value=s?1:0},[c,r]),i.jsx("primitive",{ref:f,object:c,dispose:null})}),n=16,K=new G(-1.6,2.825,k+.135),Y=`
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
`;function $(){const t=new Uint8Array(n*n*n*4),e=new m,a=new m,o=new m("#3b3066"),f=new m("#e8f4ff"),c=new m("#fff5e6");let r=0;for(let v=0;v<n;v++)for(let d=0;d<n;d++)for(let h=0;h<n;h++){e.setRGB(h/(n-1),d/(n-1),v/(n-1),z);const x=.2126*e.r+.7152*e.g+.0722*e.b;Z(e,a),e.lerp(a,.22);const j=Math.max(0,1-x/.28),M=Math.max(0,(x-.55)/.45),E=Math.max(0,1-Math.abs(x-.42)/.42);e.lerp(o,j*.11),e.lerp(f,E*.05),e.lerp(c,M*.08),e.convertLinearToSRGB(),t[r++]=Math.round(g.clamp(e.r,0,1)*255),t[r++]=Math.round(g.clamp(e.g,0,1)*255),t[r++]=Math.round(g.clamp(e.b,0,1)*255),t[r++]=255}const s=new B(t,n,n,n);return s.format=I,s.type=U,s.minFilter=b,s.magFilter=b,s.unpackAlignment=1,s.needsUpdate=!0,s}class q extends C{constructor(e,a,o){super("PaletteLutEffect",Y,{blendFunction:p.NORMAL,attributes:y.DEPTH,uniforms:new Map([["uLut",new l(e)],["uStrength",new l(a)],["uClipToWorld",new l(new O)],["uSignPos",new l(K)]])}),this.view=o}update(){this.uniforms.get("uClipToWorld").value.multiplyMatrices(this.view.matrixWorld,this.view.projectionMatrixInverse)}}const J=u.forwardRef(function({strength:e=.85},a){const o=u.useMemo($,[]),f=S(r=>r.camera),c=u.useMemo(()=>new q(o,e,f),[o,e,f]);return u.useEffect(()=>()=>o.dispose(),[o]),i.jsx("primitive",{ref:a,object:c,dispose:null})}),Q=new F(5e-4,5e-4);function se(){const t=u.useRef(null);u.useEffect(()=>{t.current&&(t.current.target=w)},[]);const{camera:e}=S();return V(()=>{t.current&&(t.current.cocMaterial.focusRange=Math.max(4,e.position.distanceTo(w)*.4))}),i.jsxs(T,{multisampling:4,enableNormalPass:!0,children:[i.jsx(R,{blendFunction:p.MULTIPLY,samples:24,rings:5,radius:.06,intensity:2.4,luminanceInfluence:.65,depthAwareUpsampling:!0,resolutionScale:.5,bias:.04,worldDistanceThreshold:30,worldDistanceFalloff:8,worldProximityThreshold:.6,worldProximityFalloff:.3,color:"#2c2463"}),i.jsx(_,{strength:.7}),i.jsx(A,{ref:t,focusRange:4,bokehScale:1.76,height:480}),i.jsx(D,{luminanceThreshold:.85,luminanceSmoothing:.25,intensity:.52,mipmapBlur:!0}),i.jsx(N,{blendFunction:p.NORMAL,offset:Q,radialModulation:!0,modulationOffset:.45}),i.jsx(J,{strength:.85}),i.jsx(P,{offset:.22,darkness:.42})]})}export{se as default};
