import{r as c,j as f}from"./react-BGQkUaTG.js";import{E as j,a as w,b as y,B as p,c as L,C as D,V as R,d as A,S as P,D as z,e as N}from"./fx-DJihHTAF.js";import{s as k,F as I,c as b}from"./SceneCanvas-Dk24lookA.js";import{aD as l,m,e as M,at as Z,ab as g,bf as B,f as O,U,G as C,p as G,d as V}from"./three-C9_6UKHt.js";import{u as S,a as W}from"./r3f-BNluzLWJ.js";import"./preload-C1FmrZbK.js";import"./index-Dk24lookA.js";const H=`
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
`;class q extends w{constructor(e,o,n){super("LigneClaireEffect",H,{blendFunction:p.NORMAL,attributes:y.DEPTH,uniforms:new Map([["uInk",new l(new m(o))],["uStrength",new l(e)],["uFade",new l(new M(...n))],["uNormals",new l(null)],["uHasNormals",new l(0)]])})}}const $=c.forwardRef(function({strength:e=.72,color:o="#271d3a",fade:n=[26,62]},a){const s=c.useMemo(()=>new q(e,o,n),[e,o,n[0],n[1]]),{normalPass:u}=c.useContext(j);return c.useEffect(()=>{const i=(u==null?void 0:u.texture)??null;s.uniforms.get("uNormals").value=i,s.uniforms.get("uHasNormals").value=i?1:0},[s,u]),f.jsx("primitive",{ref:a,object:s,dispose:null})}),r=16,K=new V(-1.6,2.825,I+.135),Y=`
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
`;function _(){const t=new Uint8Array(r*r*r*4),e=new m,o=new m,n=new m("#3b3066"),a=new m("#e8f4ff"),s=new m("#fff5e6");let u=0;for(let v=0;v<r;v++)for(let d=0;d<r;d++)for(let h=0;h<r;h++){e.setRGB(h/(r-1),d/(r-1),v/(r-1),Z);const x=.2126*e.r+.7152*e.g+.0722*e.b;k(e,o),e.lerp(o,.22);const E=Math.max(0,1-x/.28),F=Math.max(0,(x-.55)/.45),T=Math.max(0,1-Math.abs(x-.42)/.42);e.lerp(n,E*.11),e.lerp(a,T*.05),e.lerp(s,F*.08),e.convertLinearToSRGB(),t[u++]=Math.round(g.clamp(e.r,0,1)*255),t[u++]=Math.round(g.clamp(e.g,0,1)*255),t[u++]=Math.round(g.clamp(e.b,0,1)*255),t[u++]=255}const i=new B(t,r,r,r);return i.format=O,i.type=U,i.minFilter=C,i.magFilter=C,i.unpackAlignment=1,i.needsUpdate=!0,i}class J extends w{constructor(e,o,n){super("PaletteLutEffect",Y,{blendFunction:p.NORMAL,attributes:y.DEPTH,uniforms:new Map([["uLut",new l(e)],["uStrength",new l(o)],["uClipToWorld",new l(new G)],["uSignPos",new l(K)]])}),this.view=n}update(){this.uniforms.get("uClipToWorld").value.multiplyMatrices(this.view.matrixWorld,this.view.projectionMatrixInverse)}}const Q=`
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
`;class X extends w{constructor(){super("PageTintEffect",Q,{blendFunction:p.NORMAL})}}function ee({grade:t=.85}){const e=S(a=>a.camera),{pass:o,lut:n}=c.useMemo(()=>{const a=_();return{pass:new L(e,new D({blendFunction:p.NORMAL,offset:new M(5e-4,5e-4),radialModulation:!0,modulationOffset:.45}),new J(a,t,e),new R({offset:.22,darkness:.42}),new X),lut:a}},[e,t]);return c.useEffect(()=>()=>{o.dispose(),n.dispose()},[o,n]),f.jsx("primitive",{object:o,dispose:null})}function ce(){const t=c.useRef(null);c.useEffect(()=>{t.current&&(t.current.target=b)},[]);const{camera:e,size:o,viewport:n}=S(),a=c.useRef(null);return c.useEffect(()=>{const s=a.current;s&&(s.outputBuffer.samples&&(s.outputBuffer.samples=0,s.outputBuffer.dispose()),s.setSize(o.width,o.height))},[n.dpr,o]),W(()=>{t.current&&(t.current.cocMaterial.focusRange=Math.max(4,e.position.distanceTo(b)*.4))}),f.jsxs(A,{ref:a,multisampling:4,enableNormalPass:!0,children:[f.jsx(P,{blendFunction:p.MULTIPLY,samples:24,rings:5,radius:.06,intensity:2.4,luminanceInfluence:.65,depthAwareUpsampling:!0,resolutionScale:.5,bias:.04,worldDistanceThreshold:30,worldDistanceFalloff:8,worldProximityThreshold:.6,worldProximityFalloff:.3,color:"#2c2463"}),f.jsx($,{strength:.7}),f.jsx(z,{ref:t,focusRange:4,bokehScale:1.76,height:480}),f.jsx(N,{luminanceThreshold:.85,luminanceSmoothing:.25,intensity:.52,mipmapBlur:!0}),f.jsx(ee,{})]})}export{ce as default};
