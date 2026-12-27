// MeshStandardMaterial에 '구운 횃불 조명'과 절차적 표면을 더한 재질들.
// 횃불이 몇 개든 텍스처 2장만 읽으므로 비용이 일정하고, 조명이 켜졌다 꺼지는 팝핑도 없다.
import * as THREE from 'three';
import { LITE, liteMat } from './lite.js';

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
export const G = {
  uLM: { value: blank }, uLD: { value: blank }, uWorld: { value: 100 }, uTime: { value: 0 },
  uFogC: { value: new THREE.Color(0x0b0d14) }, uFogD: { value: 0.034 }, uGrunge: { value: null },
};
export const ENV = { map: null, in: null, out: null };
export const T = {}; // floor/wall/stone 텍스처 유니폼

export const PARS = /* glsl */`
uniform sampler2D uLM,uLD,uGrunge; uniform float uWorld,uTime,uFogD; uniform vec3 uFogC;
varying vec3 vWPos,vWNrm,vBind; varying vec4 vPbr;
vec4 gLM; vec3 gTorch;`;

export const LIGHT = /* glsl */`
#include <lights_fragment_begin>
{
  vec2 luv=(vWPos.xz+normalize(vWNrm+vec3(0.,1e-4,0.)).xz*.5)/uWorld;
  gLM=texture2D(uLM,luv); vec2 ld=texture2D(uLD,luv).xy;
  float hh=2.7-vWPos.y, D=dot(ld,ld)+1.6;
  float fl=1.+.035*sin(uTime*7.+vWPos.x*.21)+.03*sin(uTime*11.3+vWPos.z*.27);
  gTorch=gLM.rgb*(D/(D+hh*hh*.55))*fl;
  IncidentLight tl; tl.color=gTorch*2.6; tl.visible=true;
  tl.direction=normalize((viewMatrix*vec4(ld.x,max(hh,-1.5)*.8+.5,ld.y,0.)).xyz);
  RE_Direct(tl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
}`;
const FOG = /* glsl */`
{ float fd=length(vViewPosition); float ff=1.-exp(-uFogD*uFogD*fd*fd);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,uFogC+gLM.rgb*.055,ff);
  gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,24.); }`;

// kind: floor | wall | stone | prop | char | cloth
export function makeMat(kind, opts = {}) {
  const local = { uHit: { value: 0 }, uDis: { value: 0 }, uGlow: { value: new THREE.Color(0, 0, 0) }, ...(kind === 'char' ? { uHue: { value: new THREE.Matrix3() } } : {}) };
  if (LITE.on) return liteMat(kind, opts, G, T, local);
  const m = new THREE.MeshStandardMaterial({ vertexColors: kind !== 'cloth', roughness: 0.8, metalness: 0, ...(kind === 'char' ? { side: THREE.DoubleSide, envMap: ENV.map, envMapIntensity: 1.05 } : {}), ...opts });
  const tex = T[kind];
  const pbr = kind === 'prop' || kind === 'char';
  m.userData.u = local;
  m.customProgramCacheKey = () => 'ed-' + kind;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, local);
    if (tex) { s.uniforms.uA = tex.a; s.uniforms.uB = tex.b; }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${pbr ? 'attribute vec4 aPbr;' : ''} varying vec3 vWPos,vWNrm,vBind; varying vec4 vPbr;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vBind=position; vPbr=${pbr ? 'aPbr' : 'vec4(0.)'};
        vWPos=(modelMatrix*vec4(transformed,1.)).xyz; vWNrm=inverseTransformDirection(transformedNormal,viewMatrix);`);
    let f = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}\nuniform float uHit,uDis; uniform vec3 uGlow; ${kind === 'char' ? 'uniform mat3 uHue;' : ''}\n${tex ? 'uniform sampler2D uA,uB; vec4 gB;' : ''}\nvec4 gG;`)
      .replace('#include <lights_fragment_begin>', LIGHT)
      .replace('#include <fog_fragment>', FOG);
    if (tex) {
      f = f.replace('#include <map_fragment>', kind === 'floor' ? /* glsl */`
        { vec2 uv=vWPos.xz*.25; vec3 a=texture2D(uA,uv).rgb; gB=texture2D(uB,uv); float mv=texture2D(uGrunge,vWPos.xz*.043).r; diffuseColor.rgb*=a*a*(.55+.95*mv); gG=vec4(mv); }`
        : /* glsl */`
        vec3 tw=pow(abs(normalize(vWNrm)),vec3(6.)); tw/=tw.x+tw.y+tw.z; vec4 bx,by,bz;
        { vec3 p=vWPos*${kind === 'wall' ? '.25' : '.42'}; vec3 a=texture2D(uA,p.zy).rgb*tw.x+texture2D(uA,p.xz).rgb*tw.y+texture2D(uA,p.xy).rgb*tw.z;
          bx=texture2D(uB,p.zy); by=texture2D(uB,p.xz); bz=texture2D(uB,p.xy); gB=bx*tw.x+by*tw.y+bz*tw.z;
          float mv=texture2D(uGrunge,(vWPos.xz+vWPos.zx*.31+vWPos.y*vec2(.7,.9))*.05).r;
          diffuseColor.rgb*=a*a*(.55+.95*mv)*mix(.55,1.,smoothstep(0.,1.6,vWPos.y+mv)); }`)
        .replace('#include <roughnessmap_fragment>', kind === 'floor' ? 'float roughnessFactor=clamp(gB.z*mix(.42,1.,smoothstep(.34,.56,gG.r)),.14,1.); diffuseColor.rgb*=mix(.72,1.,smoothstep(.34,.56,gG.r));' : 'float roughnessFactor=clamp(gB.z,.08,1.);')
        .replace('#include <normal_fragment_maps>', kind === 'floor'
          ? 'normal=normalize((viewMatrix*vec4(normalize(vec3(gB.x*2.-1.,1.,gB.y*2.-1.)),0.)).xyz);'
          : 'normal=normalize(normal+(viewMatrix*vec4(vec3(0.,bx.yx*2.-1.)*tw.x+vec3(by.x*2.-1.,0.,by.y*2.-1.)*tw.y+vec3(bz.xy*2.-1.,0.)*tw.z,0.)).xyz);');
      f = f.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gB.w*gLM.a; reflectedLight.indirectSpecular*=gB.w*gLM.a*.8; reflectedLight.directDiffuse*=mix(.45,1.,gLM.a);');
    } else {
      f = f.replace('#include <map_fragment>', pbr ? /* glsl */`
        float pat=floor(vPbr.w+.02), gw=min(1.,(vPbr.w-pat)/.9), hB=0., pCav=0.;
        { vec3 tw=pow(abs(normalize(vWNrm)),vec3(3.)); tw/=tw.x+tw.y+tw.z; vec3 p=vBind*${kind === 'char' ? '.9' : '.6'};
          gG=texture2D(uGrunge,p.zy)*tw.x+texture2D(uGrunge,p.xz)*tw.y+texture2D(uGrunge,p.xy)*tw.z;
          diffuseColor.rgb*=mix(1.,.52+1.0*gG.r,gw); diffuseColor.rgb*=mix(1.,.8+.4*gG.g,gw);
          // 무늬 높이. 픽셀보다 촘촘해지면 서서히 꺼서 반짝임을 막는다
          vec3 bn=abs(normalize(cross(dFdx(vBind),dFdy(vBind))+1e-12)); vec2 q=bn.z>max(bn.x,bn.y)?vBind.xy:bn.x>bn.y?vBind.zy:vBind.xz; float px=max(length(dFdx(vBind)),length(dFdy(vBind)));
          if(pat==1.){ float s=58.; vec2 c=q*s; c.x+=mod(floor(c.y),2.)*.5; vec2 f=fract(c)-.5; float o=smoothstep(.17,.05,abs(length(f*vec2(1.,.86))-.36)); float k=smoothstep(.55,.2,px*s); pCav=(1.-o)*k; hB=o*.0034*k; }
          else if(pat==2.){ float s=150.; float w=sin(q.x*s*3.)*sin(q.y*s*3.); hB=(gG.r*.006+gG.g*.002)+w*.0004*smoothstep(.6,.2,px*s); pCav=(1.-smoothstep(.3,.6,gG.r))*.35; }
          else if(pat==3.){ hB=gG.g*.0035+gG.r*.003; pCav=(1.-smoothstep(.02,.10,gG.a))*.4*smoothstep(.012,.004,px); }
          else if(pat==4.){ float s=62.; vec2 c=q*s; float v=sin(c.x+1.6*sin(c.y*.9))*sin(c.y+1.6*sin(c.x*.9)); float o=smoothstep(-.25,.35,v); float k=smoothstep(.9,.35,px*s*.4); pCav=(1.-o)*.75*k; hB=o*.0028*k; }
          else if(pat==5.){ hB=gG.r*.012+gG.g*.0025; pCav=smoothstep(.55,.3,gG.r)*.55; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,.62,.55),smoothstep(.5,.7,gG.r)*.7); }
          else if(pat==6.){ hB=gG.r*.007+gG.g*.0016; pCav=(1.-smoothstep(.0,.07,gG.a))*.55*smoothstep(.012,.004,px)+smoothstep(.5,.3,gG.r)*.4; }
          else { hB=gG.r*.0045*vPbr.y+gG.b*.0008; }
          diffuseColor.rgb*=1.-pCav*.72; ${kind === 'char' ? 'diffuseColor.rgb*=mix(.58,1.,smoothstep(0.,1.,vWPos.y+.35*max(0.,vWNrm.y)));' : ''} }
        float dn=gG.r*.7+gG.g*.3; if(uDis>0.&&dn<uDis*1.05) discard;`
        : `gG=texture2D(uGrunge,vUvC*vec2(1.3,2.)); { float w=.5+.5*sin(vUvC.y*900.)*sin(vUvC.x*700.); diffuseColor.rgb*=(.45+1.*gG.r)*(.85+.3*w); }`);
      if (pbr) f = f
        .replace('#include <color_fragment>', `#include <color_fragment>\n${kind === 'char' ? 'diffuseColor.rgb=clamp(uHue*diffuseColor.rgb,0.,1.);' : ''}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(vPbr.x+(gG.r-.5)*.5*gw-gG.b*.15*vPbr.y+pCav*.25,.14,1.);
          // 판금 모서리의 닳은 광택 (가까이 있을 때만)
          { vec3 wn=normalize(vNormal); float cv=length(fwidth(wn))/max(1e-5,length(fwidth(vViewPosition))); float w=smoothstep(28.,95.,cv)*smoothstep(.010,.004,length(fwidth(vViewPosition)))*vPbr.y*step(pat,.5)*smoothstep(.3,.6,gG.g+.2); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.10,w*.6); }`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vPbr.y*mix(1.,smoothstep(.2,.45,gG.r),gw*.5)*(1.-pCav*.5);')
        .replace('#include <normal_fragment_maps>', `{ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec3 g=sign(dt)*(dFdx(hB)*r1+dFdy(hB)*r2); float l=abs(dt); if(l>1e-12) normal=normalize(l*normal-clamp(g/l,-1.2,1.2)*l*${kind === 'char' ? '.9' : '.5'}); }`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=${kind === 'char' ? '(uHue*vColor.rgb)' : 'vColor.rgb'}*vPbr.z+uGlow*vPbr.z;
          totalEmissiveRadiance+=vec3(1.,.30,.12)*uHit*(.10+1.3*pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),2.)); if(uDis>0.) totalEmissiveRadiance+=vec3(3.2,.9,.18)*(1.-smoothstep(0.,.07,dn-uDis*1.05));`);
      f = f.replace('#include <opaque_fragment>', `{ float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); outgoingLight+=rim*(gTorch*${kind === 'prop' ? '.12' : '.75'}+vec3(.02,.028,.05)${kind === 'prop' ? '*.2' : ''})*(diffuseColor.rgb*2.+.12); }\n#include <opaque_fragment>`);
      if (kind === 'cloth') {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvC;').replace('vBind=position;', 'vBind=position; vUvC=uv;');
        f = f.replace('#include <common>', '#include <common>\nvarying vec2 vUvC;');
      }
    }
    s.fragmentShader = f;
  };
  return m;
}

export function initMaterials(tex) {
  G.uGrunge.value = tex.grunge;
  T.floor = { a: { value: tex.floorA }, b: { value: tex.floorB } };
  T.wall = { a: { value: tex.wallA }, b: { value: tex.wallB } };
  T.stone = { a: { value: tex.stoneA }, b: { value: tex.stoneB } };
  return { floor: makeMat('floor'), wall: makeMat('wall'), stone: makeMat('stone'), prop: makeMat('prop') };
}

// 금속 반사에 쓰는 작은 환경맵
export function makeEnv(renderer, out) {
  const s = new THREE.Scene();
  const add = (c, i, p, sc) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(...p); m.scale.set(...sc); s.add(m);
  };
  if (out) { add(0x8fb4e0, 0.85, [0, 0, 0], [40, 24, 40]); add(0xffffff, 1.2, [0, 11.8, 0], [30, 0.1, 30]); add(0xfff0d0, 26, [9, 9, 6], [3.4, 3.4, 3.4]); add(0x5a5038, 0.8, [0, -7, 0], [39, 0.1, 39]); const q = new THREE.PMREMGenerator(renderer), rt = q.fromScene(s, 0.03); q.dispose(); return rt.texture; }
  add(0x1b2030, 1, [0, 0, 0], [20, 12, 20]);
  add(0x5f7fc0, 3.2, [0, 5.8, 0], [7, 0.1, 7]);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; add(0xff8a3a, 9, [Math.cos(a) * 8.5, 1.5, Math.sin(a) * 8.5], [1.1, 2.2, 1.1]); }
  add(0x2a1d14, 1, [0, -5.8, 0], [19, 0.1, 19]);
  const p = new THREE.PMREMGenerator(renderer);
  const rt = p.fromScene(s, 0.03); p.dispose();
  return rt.texture;
}
