import{r as a,j as l}from"./react-BGQkUaTG.js";import{E as L,a as C,b as y,B as p,c as T,S as R,D as A,d as D,C as z,V as N}from"./fx-CFZQaFNS.js";import{s as P,F as Z,c as w}from"./SceneCanvas-CIIxxCgD.js";import{aD as f,m,e as S,at as k,ab as x,bd as B,f as I,U,G as b,p as O,d as G}from"./three-BVbrIJPd.js";import{u as F,a as V}from"./r3f-XLI2Uv51.js";import"./preload-C1FmrZbK.js";import"./index-CqN8t-Cb.js";const H=`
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
`;class W extends C{constructor(e,n,t){super("LigneClaireEffect",H,{blendFunction:p.NORMAL,attributes:y.DEPTH,uniforms:new Map([["uInk",new f(new m(n))],["uStrength",new f(e)],["uFade",new f(new S(...t))],["uNormals",new f(null)],["uHasNormals",new f(0)]])})}}const _=a.forwardRef(function({strength:e=.72,color:n="#271d3a",fade:t=[26,62]},c){const s=a.useMemo(()=>new W(e,n,t),[e,n,t[0],t[1]]),{normalPass:i}=a.useContext(L);return a.useEffect(()=>{const u=(i==null?void 0:i.texture)??null;s.uniforms.get("uNormals").value=u,s.uniforms.get("uHasNormals").value=u?1:0},[s,i]),l.jsx("primitive",{ref:c,object:s,dispose:null})}),r=16,K=new G(-1.6,2.825,Z+.135),Y=`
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
`;function $(){const o=new Uint8Array(r*r*r*4),e=new m,n=new m,t=new m("#3b3066"),c=new m("#e8f4ff"),s=new m("#fff5e6");let i=0;for(let v=0;v<r;v++)for(let d=0;d<r;d++)for(let h=0;h<r;h++){e.setRGB(h/(r-1),d/(r-1),v/(r-1),k);const g=.2126*e.r+.7152*e.g+.0722*e.b;P(e,n),e.lerp(n,.22);const j=Math.max(0,1-g/.28),M=Math.max(0,(g-.55)/.45),E=Math.max(0,1-Math.abs(g-.42)/.42);e.lerp(t,j*.11),e.lerp(c,E*.05),e.lerp(s,M*.08),e.convertLinearToSRGB(),o[i++]=Math.round(x.clamp(e.r,0,1)*255),o[i++]=Math.round(x.clamp(e.g,0,1)*255),o[i++]=Math.round(x.clamp(e.b,0,1)*255),o[i++]=255}const u=new B(o,r,r,r);return u.format=I,u.type=U,u.minFilter=b,u.magFilter=b,u.unpackAlignment=1,u.needsUpdate=!0,u}class q extends C{constructor(e,n,t){super("PaletteLutEffect",Y,{blendFunction:p.NORMAL,attributes:y.DEPTH,uniforms:new Map([["uLut",new f(e)],["uStrength",new f(n)],["uClipToWorld",new f(new O)],["uSignPos",new f(K)]])}),this.view=t}update(){this.uniforms.get("uClipToWorld").value.multiplyMatrices(this.view.matrixWorld,this.view.projectionMatrixInverse)}}const J=a.forwardRef(function({strength:e=.85},n){const t=a.useMemo($,[]),c=F(i=>i.camera),s=a.useMemo(()=>new q(t,e,c),[t,e,c]);return a.useEffect(()=>()=>t.dispose(),[t]),l.jsx("primitive",{ref:n,object:s,dispose:null})}),Q=new S(5e-4,5e-4);function se(){const o=a.useRef(null);a.useEffect(()=>{o.current&&(o.current.target=w)},[]);const{camera:e,size:n,viewport:t}=F(),c=a.useRef(null);return a.useEffect(()=>{var s;(s=c.current)==null||s.setSize(n.width,n.height)},[t.dpr,n]),V(()=>{o.current&&(o.current.cocMaterial.focusRange=Math.max(4,e.position.distanceTo(w)*.4))}),l.jsxs(T,{ref:c,multisampling:4,enableNormalPass:!0,children:[l.jsx(R,{blendFunction:p.MULTIPLY,samples:24,rings:5,radius:.06,intensity:2.4,luminanceInfluence:.65,depthAwareUpsampling:!0,resolutionScale:.5,bias:.04,worldDistanceThreshold:30,worldDistanceFalloff:8,worldProximityThreshold:.6,worldProximityFalloff:.3,color:"#2c2463"}),l.jsx(_,{strength:.7}),l.jsx(A,{ref:o,focusRange:4,bokehScale:1.76,height:480}),l.jsx(D,{luminanceThreshold:.85,luminanceSmoothing:.25,intensity:.52,mipmapBlur:!0}),l.jsx(z,{blendFunction:p.NORMAL,offset:Q,radialModulation:!0,modulationOffset:.45}),l.jsx(J,{strength:.85}),l.jsx(N,{offset:.22,darkness:.42})]})}export{se as default};
