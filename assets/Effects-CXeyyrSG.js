import{r as v,j as w}from"./react-BGQkUaTG.js";import{E as D,a as S,b as T,B as y,c as E,C as k,V as L,d as P,S as H,e as I}from"./fx-BKKEEMVS.js";import{l,s as B,F as O,g as C,a as R}from"./SceneCanvas-DeMjSP4m.js";import{a1 as N,au as j,bf as G,aD as h,m as b,e as F,at as U,ab as z,bg as q,f as W,U as V,G as M,p as $,d as K}from"./three-39wYMPe3.js";import{u as A}from"./r3f-vim-z8EP.js";import"./preload-C1FmrZbK.js";import"./index-CGskKdS2.js";function Z(o){var r;const e=(r=o==null?void 0:o.renderPass)==null?void 0:r.overrideMaterialManager;if(!e||e.material.userData.cutOut)return;const n=e.material;n.userData.cutOut=!0;const s=new N({visible:!1}),m=new Map,p=t=>{const a=t.map,x=[a.uuid,t.alphaTest,t.side].join("|"),g=m.get(x);if(g)return g;const u=n.clone();return u.side=t.side,u.onBeforeCompile=i=>{i.uniforms.uHoles={value:a},i.uniforms.uHolesAt={value:a.matrix},i.uniforms.uHolesCut={value:t.alphaTest},i.vertexShader=i.vertexShader.replace("void main() {",`uniform mat3 uHolesAt;
varying vec2 vHoles;
void main() {
vHoles = ( uHolesAt * vec3( uv, 1.0 ) ).xy;`),i.fragmentShader=i.fragmentShader.replace("void main() {",`uniform sampler2D uHoles;
uniform float uHolesCut;
varying vec2 vHoles;
void main() {
if ( texture2D( uHoles, vHoles ).a < uHolesCut ) discard;`)},u.customProgramCacheKey=()=>"normals-with-holes",m.set(x,u),u};e.render=(t,a,x)=>{const g=t.shadowMap.enabled,u=[];t.shadowMap.enabled=!1,a.traverseVisible(i=>{const f=i,d=f.material;!f.isMesh||!d||d.visible===!1||(u.push([f,d]),f.material=d.depthWrite===!1?s:d.alphaTest>0&&d.map&&f.geometry.getAttribute("uv")?p(d):n)}),t.render(a,x),u.forEach(([i,f])=>i.material=f),t.shadowMap.enabled=g}}const Y=`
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
`,_=2.5;class J extends S{constructor(e,n,s){super("LigneClaireEffect",Y,{blendFunction:y.NORMAL,attributes:T.DEPTH,uniforms:new Map([["uInk",new h(new b(n))],["uStrength",new h(e)],["uFade",new h(new F(...s))],["uNormals",new h(null)],["uDepth",new h(null)]])})}}const Q=v.forwardRef(function({strength:e=l.ink,color:n=l.inkColor,fade:s=[26,62]},m){const p=v.useMemo(()=>new J(e,n,s),[e,n,s[0],s[1]]),{normalPass:r}=v.useContext(D),t=A(a=>a.viewport.dpr);return v.useLayoutEffect(()=>{if(!r)return;Z(r);const a=r.renderTarget;a.depthTexture||(a.depthTexture=new j(a.width,a.height,G),a.dispose()),p.uniforms.get("uNormals").value=r.texture,p.uniforms.get("uDepth").value=a.depthTexture},[p,r]),v.useLayoutEffect(()=>{r&&(r.resolution.scale=Math.min(2,Math.max(1,_/t)))},[r,t]),w.jsx("primitive",{ref:m,object:p,dispose:null})}),c=16,X=new K(-1.6,2.825,O+.135),ee=`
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
`;function te(){const o=new Uint8Array(c*c*c*4),e=new b,n=new b,s=new b("#3b3066"),m=new b("#e8f4ff"),p=new b("#fff5e6");let r=0;for(let a=0;a<c;a++)for(let x=0;x<c;x++)for(let g=0;g<c;g++){e.setRGB(g/(c-1),x/(c-1),a/(c-1),U);const u=.2126*e.r+.7152*e.g+.0722*e.b;B(e,n),e.lerp(n,.22);const i=Math.max(0,1-u/.28),f=Math.max(0,(u-.55)/.45),d=Math.max(0,1-Math.abs(u-.42)/.42);e.lerp(s,i*.11),e.lerp(m,d*.05),e.lerp(p,f*.08),e.convertLinearToSRGB(),o[r++]=Math.round(z.clamp(e.r,0,1)*255),o[r++]=Math.round(z.clamp(e.g,0,1)*255),o[r++]=Math.round(z.clamp(e.b,0,1)*255),o[r++]=255}const t=new q(o,c,c,c);return t.format=W,t.type=V,t.minFilter=M,t.magFilter=M,t.unpackAlignment=1,t.needsUpdate=!0,t}class oe extends S{constructor(e,n,s){super("PaletteLutEffect",ee,{blendFunction:y.NORMAL,attributes:T.DEPTH,uniforms:new Map([["uLut",new h(e)],["uStrength",new h(n)],["uClipToWorld",new h(new $)],["uSignPos",new h(X)]])}),this.view=s}update(){this.uniforms.get("uClipToWorld").value.multiplyMatrices(this.view.matrixWorld,this.view.projectionMatrixInverse)}}const ne=`
const vec3 TOP = ${C(l.tint[0])};
const vec3 MID = ${C(l.tint[1])};
const vec3 LOW = ${C(l.tint[2])};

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
  outputColor = vec4( decode( mix( c, soft, ${R(l.tintAmount)} ) ), inputColor.a );
}
`;class se extends S{constructor(){super("PageTintEffect",ne,{blendFunction:y.NORMAL})}}function ae({grade:o=l.grade}){const e=A(m=>m.camera),{pass:n,lut:s}=v.useMemo(()=>{const m=te();return{pass:new E(e,new k({blendFunction:y.NORMAL,offset:new F(5e-4,5e-4),radialModulation:!0,modulationOffset:.45}),new oe(m,o,e),new L({offset:l.vignette[0],darkness:l.vignette[1]}),new se),lut:m}},[e,o]);return v.useEffect(()=>()=>{n.dispose(),s.dispose()},[n,s]),w.jsx("primitive",{object:n,dispose:null})}function fe(){const{size:o,viewport:e}=A(),n=v.useRef(null);return v.useEffect(()=>{const s=n.current;s&&(s.outputBuffer.samples&&(s.outputBuffer.samples=0,s.outputBuffer.dispose()),s.setSize(o.width,o.height))},[e.dpr,o]),w.jsxs(P,{ref:n,multisampling:4,enableNormalPass:!0,children:[w.jsx(H,{blendFunction:y.MULTIPLY,samples:24,rings:5,radius:.06,intensity:2.4,luminanceInfluence:.65,depthAwareUpsampling:!0,resolutionScale:.5,bias:.04,worldDistanceThreshold:30,worldDistanceFalloff:8,worldProximityThreshold:.6,worldProximityFalloff:.3,color:"#2c2463"}),w.jsx(Q,{}),w.jsx(I,{luminanceThreshold:l.bloomFrom,luminanceSmoothing:l.bloomSoft,intensity:l.bloom,mipmapBlur:!0}),w.jsx(ae,{})]})}export{fe as default};
