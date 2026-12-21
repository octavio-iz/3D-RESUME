import{r as n,j as e}from"./react-BGQkUaTG.js";import{E as p,a as d,b as h,B as l,c as x,S as g,D as w,d as b,C as j,V as C}from"./fx-BdcBr1j3.js";import{c as f}from"./SceneCanvas-DREUKDqt.js";import{aD as r,m as y,e as m}from"./three-DphX78qv.js";import{u as E,a as F}from"./r3f-0cKwNJPl.js";import"./preload-C1FmrZbK.js";import"./index-jRVacMnC.js";const D=`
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
`;class Z extends d{constructor(o,i,a){super("LigneClaireEffect",D,{blendFunction:l.NORMAL,attributes:h.DEPTH,uniforms:new Map([["uInk",new r(new y(i))],["uStrength",new r(o)],["uFade",new r(new m(...a))],["uNormals",new r(null)],["uHasNormals",new r(0)]])})}}const A=n.forwardRef(function({strength:o=.72,color:i="#271d3a",fade:a=[26,62]},v){const s=n.useMemo(()=>new Z(o,i,a),[o,i,a[0],a[1]]),{normalPass:u}=n.useContext(p);return n.useEffect(()=>{const c=(u==null?void 0:u.texture)??null;s.uniforms.get("uNormals").value=c,s.uniforms.get("uHasNormals").value=c?1:0},[s,u]),e.jsx("primitive",{ref:v,object:s,dispose:null})}),z=new m(5e-4,5e-4);function I(){const t=n.useRef(null);n.useEffect(()=>{t.current&&(t.current.target=f)},[]);const{camera:o}=E();return F(()=>{t.current&&(t.current.cocMaterial.focusRange=Math.max(4,o.position.distanceTo(f)*.4))}),e.jsxs(x,{multisampling:4,enableNormalPass:!0,children:[e.jsx(g,{blendFunction:l.MULTIPLY,samples:24,rings:5,radius:.06,intensity:2.4,luminanceInfluence:.65,depthAwareUpsampling:!0,resolutionScale:.5,bias:.04,worldDistanceThreshold:30,worldDistanceFalloff:8,worldProximityThreshold:.6,worldProximityFalloff:.3,color:"#2c2463"}),e.jsx(A,{strength:.7}),e.jsx(w,{ref:t,focusRange:4,bokehScale:1.76,height:480}),e.jsx(b,{luminanceThreshold:.85,luminanceSmoothing:.25,intensity:.52,mipmapBlur:!0}),e.jsx(j,{blendFunction:l.NORMAL,offset:z,radialModulation:!0,modulationOffset:.45}),e.jsx(C,{offset:.22,darkness:.42})]})}export{I as default};
