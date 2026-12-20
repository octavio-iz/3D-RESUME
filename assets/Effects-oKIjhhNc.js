import{r as a,j as e}from"./react-BGQkUaTG.js";import{E as m,a as d,B as s,b as p,S as h,D as v,c as x,C as g,V as b}from"./fx-wLzbUWBw.js";import{c as u}from"./SceneCanvas-C_oebIcA.js";import{aD as r,m as w,e as c}from"./three-A9GKkaLb.js";import{u as F,a as C}from"./r3f-DTpBe66I.js";import"./index-HHJoky8Z.js";const j=`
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
`;class E extends m{constructor(o,i,n){super("LigneClaireEffect",j,{blendFunction:s.NORMAL,attributes:d.DEPTH,uniforms:new Map([["uInk",new r(new w(i))],["uStrength",new r(o)],["uFade",new r(new c(...n))]])})}}const y=a.forwardRef(function({strength:o=.72,color:i="#271d3a",fade:n=[26,62]},l){const f=a.useMemo(()=>new E(o,i,n),[o,i,n[0],n[1]]);return e.jsx("primitive",{ref:l,object:f,dispose:null})}),L=new c(5e-4,5e-4);function T(){const t=a.useRef(null);a.useEffect(()=>{t.current&&(t.current.target=u)},[]);const{camera:o}=F();return C(()=>{t.current&&(t.current.cocMaterial.focusRange=Math.max(4,o.position.distanceTo(u)*.4))}),e.jsxs(p,{multisampling:4,enableNormalPass:!0,children:[e.jsx(h,{blendFunction:s.MULTIPLY,samples:24,rings:5,radius:.06,intensity:2.4,luminanceInfluence:.65,depthAwareUpsampling:!0,bias:.04,worldDistanceThreshold:30,worldDistanceFalloff:8,worldProximityThreshold:.6,worldProximityFalloff:.3,color:"#2c2463"}),e.jsx(y,{strength:.7}),e.jsx(v,{ref:t,focusRange:4,bokehScale:1.76,height:480}),e.jsx(x,{luminanceThreshold:.85,luminanceSmoothing:.25,intensity:.52,mipmapBlur:!0}),e.jsx(g,{blendFunction:s.NORMAL,offset:L,radialModulation:!0,modulationOffset:.45}),e.jsx(b,{offset:.22,darkness:.42})]})}export{T as default};
