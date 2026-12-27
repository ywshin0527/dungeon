// 지상의 땅과 바위: 여섯 가지 재질을 높이에 따라 섞고, 절벽은 옆에서도 결이 보이게 입힌다
import * as THREE from 'three';
import { G, LIGHT, PARS } from './materials.js';
import { LITE } from './lite.js';
import { imgs } from './foliage.js';

const files = import.meta.glob('./tex/g_*.{jpg,webp}', { query: '?inline', import: 'default', eager: true });
export const LAYER = { litter: 0, dirt: 1, rock: 2, sand: 3, snow: 4, grass: 5 };
let A = null, B = null;
const img = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('재질 ' + n)); i.src = files[`./tex/g_${n}.jpg`] ?? files[`./tex/g_${n}.webp`]; });
// 처음 지상에 나갈 때 한 번만 푼다
let job = null;
export const loadGround = () => (job ??= (async () => {
  const names = Object.keys(LAYER), S = LITE.on ? 256 : 512, a = await Promise.all(names.map(img)), b = await Promise.all(names.map((n) => img(n + '_n'))); [imgs.barkA, imgs.barkB, imgs.barkP, imgs.leaves] = await Promise.all(['barkA', 'barkB', 'barkP', 'leaves'].map(img));
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }), pack = (l, hs) => { const d = new Uint8Array(S * S * 4 * l.length); l.forEach((im, i) => { x.drawImage(im, 0, 0, S, S); d.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); }); if (hs) hs.forEach((im, i) => { x.drawImage(im, 0, 0, S, S); const h = x.getImageData(0, 0, S, S).data, o = i * S * S * 4; for (let k = 0; k < S * S * 4; k += 4) d[o + k + 3] = h[k + 2]; }); const t = new THREE.DataArrayTexture(d, S, S, l.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = LITE.on ? 1 : 3; if (hs) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }; A = pack(a, b); if (!LITE.on) B = pack(b);
})());

// aPbr = 길, 바위, 윗면(눈·풀), 젖음. L = [바탕, 길, 바위, 윗면]. 픽셀마다 가장 진한 두 겹만 읽어 비용을 묶어 둔다
export function groundMat(L, { scale = 0.4, rock = 0.3, bump = 1, tint = 0xffffff } = {}) {
  const lite = LITE.on, m = new THREE.MeshLambertMaterial({ vertexColors: true, color: tint });
  const pick = (n) => `{ int k=${n}; vec2 q,qx,qy; float l; if(k==2){ l=uLy.z; q=ax?r3.zy:ay?r3.xz:r3.xy; ${lite ? '' : 'qx=ax?rx.zy:ay?rx.xz:rx.xy; qy=ax?ry.zy:ay?ry.xz:ry.xy;'} } else { l=k==0?uLy.x:k==1?uLy.y:uLy.w; q=u; ${lite ? '' : 'qx=ux; qy=uy;'} }`;
  m.customProgramCacheKey = () => 'ground' + lite; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, { uGA: { value: A }, uGB: { value: B }, uLy: { value: new THREE.Vector4(...L.map((k) => LAYER[k])) }, uSc: { value: new THREE.Vector3(scale, rock, bump) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aPbr; varying vec3 vWPos,vWNrm,vBind; varying vec4 vPbr; ${lite ? 'uniform sampler2D uLM,uLD; uniform float uWorld; varying vec3 vT;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\nvPbr=aPbr; vBind=position; vWPos=(modelMatrix*vec4(transformed,1.)).xyz; vWNrm=inverseTransformDirection(transformedNormal,viewMatrix); ${lite ? '{ vec2 l=clamp(vWPos.xz/uWorld,0.,1.); vec4 a=textureLod(uLM,l,0.); vec2 ld=textureLod(uLD,l,0.).xy; float hh=2.7-vWPos.y,D=dot(ld,ld)+1.6; vT=a.rgb*(D/(D+hh*hh*.55))*max(.15,2./sqrt(4.+dot(ld,ld))); }' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${lite ? 'varying vec3 vWPos,vWNrm,vBind,vT; varying vec4 vPbr; uniform sampler2D uGrunge; uniform float uFogD; uniform vec3 uFogC;' : PARS}\nprecision ${lite ? 'mediump' : 'highp'} sampler2DArray; uniform sampler2DArray uGA,uGB; uniform vec4 uLy; uniform vec3 uSc; vec3 gWN; float gRg;`)
      .replace('#include <map_fragment>', `{
        vec3 wn=normalize(vWNrm), aw=abs(wn); vec2 gv=texture2D(uGrunge,vWPos.xz*.037).rg, gm=${lite ? 'gv.gr' : 'texture2D(uGrunge,vWPos.xz*.21).rg'}; vec2 u=vWPos.xz*uSc.x; vec3 r3=vWPos*uSc.y; ${lite ? '' : 'vec2 ux=dFdx(u),uy=dFdy(u); vec3 rx=dFdx(r3),ry=dFdy(r3); aw+=(gm.r-.5)*.25;'} bool ax=aw.x>aw.z&&aw.x>aw.y, ay=!ax&&aw.y>aw.z;
        vec3 p3=clamp(vPbr.xyz+(gm.rrg-.5)*vec3(.5,.7,.6)*step(.02,vPbr.xyz),0.,1.); p3.z*=smoothstep(.45,.75,wn.y+(gm.r-.5)*.3);
        vec4 w; w.w=p3.z; w.z=p3.y*(1.-w.w); w.y=p3.x*(1.-w.z-w.w); w.x=max(0.,1.-w.y-w.z-w.w);
        int i1=0; float m1=w.x; if(w.y>m1){i1=1;m1=w.y;} if(w.z>m1){i1=2;m1=w.z;} if(w.w>m1){i1=3;m1=w.w;}
        int i2=i1==0?1:0; float m2=i1==0?w.y:w.x; if(i1!=1&&w.y>m2){i2=1;m2=w.y;} if(i1!=2&&w.z>m2){i2=2;m2=w.z;} if(i1!=3&&w.w>m2){i2=3;m2=w.w;}
        vec4 c1,c2; vec3 n1=vec3(0.),n2=n1;
        ${lite ? `float dl=log2(max(1.,length(vViewPosition)*uSc.x*.52/max(.35,aw.y)));
        ${pick('i1')} c1=textureLod(uGA,vec3(q,l),k==2?dl-.4:dl); } ${pick('i2')} c2=vec4(0.); if(m2>.02) c2=textureLod(uGA,vec3(q,l),k==2?dl-.4:dl); }`
        : `${pick('i1')} c1=textureGrad(uGA,vec3(q,l),qx,qy); vec2 b=textureGrad(uGB,vec3(q,l),qx,qy).rg*2.-1.; n1=k==2?(ax?vec3(0.,b.yx):ay?vec3(b.x,0.,b.y):vec3(b,0.))*1.25:vec3(b.x,0.,b.y); c1.rgb=mix(c1.rgb,textureGrad(uGA,vec3(q.yx*vec2(.37,-.37)+.31,l),qx.yx*.37,qy.yx*.37).rgb,.35); }
        ${pick('i2')} if(m2>.02){ c2=textureGrad(uGA,vec3(q,l),qx,qy); vec2 b=textureGrad(uGB,vec3(q,l),qx,qy).rg*2.-1.; n2=k==2?(ax?vec3(0.,b.yx):ay?vec3(b.x,0.,b.y):vec3(b,0.))*1.25:vec3(b.x,0.,b.y); } else c2=vec4(0.); }`}
        vec2 hw=vec2(c1.a+m1*2.2,m2>.02?c2.a+m2*2.2:-9.); hw=max(hw-(max(hw.x,hw.y)-.38),0.); hw/=hw.x+hw.y; float H=c1.a*hw.x+c2.a*hw.y, wet=vPbr.w;
        diffuseColor.rgb*=(c1.rgb*hw.x+c2.rgb*hw.y)*(.62+.5*gv.g)*(.42+.62*H)*(1.-.45*wet); gWN=normalize(wn+(n1*hw.x+n2*hw.y)*uSc.z); gRg=mix(.95,.3,wet); }`)
      .replace('#include <fog_fragment>', '{ float fd=length(vViewPosition); gl_FragColor.rgb=clamp(mix(gl_FragColor.rgb,uFogC,1.-exp(-uFogD*uFogD*fd*fd)),0.,24.); }');
    if (lite) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse+=vT*.62*diffuseColor.rgb;');
    else s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gWN,0.)).xyz);').replace('#include <lights_fragment_begin>', LIGHT).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=1.35; { vec3 rv=reflect(-normalize(vViewPosition),normal); reflectedLight.directDiffuse+=directionalLights[0].color*pow(saturate(dot(rv,directionalLights[0].direction)),mix(14.,60.,1.-gRg))*mix(.012,.12,1.-gRg); }');
  }; return m;
}
