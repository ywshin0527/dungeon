// 휴대폰과 저사양 PC용 가벼운 렌더링: 짧은 재질, 구운 텍스처, 원형 그림자
import * as THREE from 'three';
import floorA from './tex/floorA.jpg?inline';
import floorB from './tex/floorB.jpg?inline';
import wallA from './tex/wallA.jpg?inline';
import wallB from './tex/wallB.jpg?inline';
import stoneA from './tex/stoneA.jpg?inline';
import stoneB from './tex/stoneB.jpg?inline';
import grunge from './tex/grunge.jpg?inline';

export const LITE = { on: false };
const UA = navigator.userAgent;
export const MOBILE = /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(UA) || (/Mac/.test(UA) && navigator.maxTouchPoints > 1) || (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches);

// 휴대폰 그래픽칩이 계산하다 멈추지 않도록 미리 구워 둔 그림을 쓴다 (tools/bake.mjs로 생성)
export async function loadTextures() {
  const o = {}; await Promise.all(Object.entries({ floorA, floorB, wallA, wallB, stoneA, stoneB, grunge }).map(async ([k, src]) => {
    const i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error('텍스처 ' + k)); i.src = src; });
    const t = new THREE.Texture(i); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 2; t.needsUpdate = true; o[k] = t;
  })); return o;
}

const LIGHT = /* glsl */`
#include <lights_fragment_begin>
{ vec3 tv=(viewMatrix*vec4(vTd,0.)).xyz; float ndl=max(dot(normal,tv),0.); reflectedLight.directDiffuse+=gTorch*2.6*ndl*diffuseColor.rgb*RECIPROCAL_PI*(1.-mtl*.62);
  vec3 vd=normalize(vViewPosition), hv=normalize(tv+vd); float s=pow(max(dot(normal,hv),0.),mix(70.,7.,rgh));
  reflectedLight.directDiffuse+=gTorch*s*(1.-rgh)*mix(vec3(.16),diffuseColor.rgb*1.5,mtl);
  if(mtl>.05){ vec3 r=inverseTransformDirection(reflect(-vd,normal),viewMatrix); reflectedLight.indirectDiffuse+=diffuseColor.rgb*mtl*(1.05-rgh)*.62*(mix(vec3(.20,.12,.07),vec3(.62,.78,1.15),smoothstep(-.1,.95,r.y))+gTorch*.35*smoothstep(.5,-.1,abs(r.y-.1))); } }`;
export function liteMat(kind, opts, G, T, local) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: kind !== 'cloth', ...(kind === 'char' ? { side: THREE.DoubleSide } : {}), color: opts.color ?? 0xffffff, ...(opts.side != null ? { side: opts.side } : {}) }), tex = T[kind], pbr = kind === 'prop' || kind === 'char';
  m.userData.u = local; m.customProgramCacheKey = () => 'lite-' + kind;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, local); if (tex) { s.uniforms.uA = tex.a; s.uniforms.uB = tex.b; }
    const V = `varying vec3 vWPos,vWNrm,vBind,vTd; varying vec4 vPbr;`, P = `${V} uniform sampler2D uLM,uLD,uGrunge; uniform float uWorld,uTime,uFogD; uniform vec3 uFogC;`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${V} ${pbr ? 'attribute vec4 aPbr;' : ''} ${tex ? '' : 'uniform sampler2D uLM,uLD; uniform float uWorld,uTime; varying vec4 vT;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vBind=position; vPbr=${pbr ? 'aPbr' : 'vec4(.9,0.,0.,.9)'}; vWPos=(modelMatrix*vec4(transformed,1.)).xyz; vWNrm=inverseTransformDirection(transformedNormal,viewMatrix); vTd=vec3(0.,1.,0.);
        ${tex ? '' : `{ vec2 l=vWPos.xz/uWorld; vec4 a=textureLod(uLM,l,0.); vec2 ld=textureLod(uLD,l,0.).xy; float hh=2.7-vWPos.y,D=dot(ld,ld)+1.6; float fl=1.+.035*sin(uTime*7.+vWPos.x*.21)+.03*sin(uTime*11.3+vWPos.z*.27); vT=vec4(a.rgb*(D/(D+hh*hh*.55))*fl,a.a); vTd=normalize(vec3(ld.x,max(hh,-1.5)*.8+.5,ld.y)); }`}`);
    const torch = tex ? `vec2 luv=(vWPos.xz+normalize(vWNrm+vec3(0.,1e-4,0.)).xz*.5)/uWorld; vec4 gLM=texture2D(uLM,luv); vec2 ld=texture2D(uLD,luv).xy; float hh=2.7-vWPos.y,D=dot(ld,ld)+1.6; vec3 gTorch=gLM.rgb*(D/(D+hh*hh*.55))*(1.+.035*sin(uTime*7.+vWPos.x*.21)+.03*sin(uTime*11.3+vWPos.z*.27)); vec3 vTd=normalize(vec3(ld.x,max(hh,-1.5)*.8+.5,ld.y));` : 'vec4 gLM=vec4(vT.rgb,vT.a); vec3 gTorch=vT.rgb;';
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${tex ? P.replace(',vTd', '') : P + ' varying vec4 vT;'} uniform float uHit,uDis; uniform vec3 uGlow; ${kind === 'char' ? 'uniform mat3 uHue;' : ''} ${tex ? 'uniform sampler2D uA,uB;' : ''}`)
      .replace('#include <lights_fragment_begin>', LIGHT)
      .replace('#include <fog_fragment>', '{ float fd=length(vViewPosition),ff=1.-exp(-uFogD*uFogD*fd*fd); gl_FragColor.rgb=clamp(mix(gl_FragColor.rgb,uFogC+gLM.rgb*.055,ff),0.,24.); }')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gLM.a; reflectedLight.directDiffuse*=mix(.45,1.,gLM.a);');
    if (tex) f = f.replace('#include <map_fragment>', `${torch} float mtl=0.; ${kind === 'floor' ? 'vec2 uv=vWPos.xz*.25; vec3 wn=vec3(0.,1.,0.);' : `vec3 wa=abs(vWNrm); vec3 pp=vWPos*${kind === 'wall' ? '.25' : '.42'}; bool ax=wa.x>wa.z&&wa.x>wa.y, ay=!ax&&wa.y>wa.z; vec2 uv=ax?pp.zy:ay?pp.xz:pp.xy;`}
        vec3 ca=texture2D(uA,uv).rgb, nb=texture2D(uB,uv).rgb; float mv=texture2D(uGrunge,(vWPos.xz+vWPos.y*vec2(.7,.9))*.045).r; float rgh=clamp(nb.z,.1,1.);
        diffuseColor.rgb*=ca*ca*(.55+.95*mv)${kind === 'floor' ? '' : '*mix(.55,1.,smoothstep(0.,1.6,vWPos.y+mv))'};`)
      .replace('#include <normal_fragment_maps>', kind === 'floor' ? 'normal=normalize((viewMatrix*vec4(nb.x*2.-1.,1.,nb.y*2.-1.,0.)).xyz);' : '{ vec2 q=nb.xy*2.-1.; normal=normalize(normal+(viewMatrix*vec4(ax?vec3(0.,q.yx):ay?vec3(q.x,0.,q.y):vec3(q,0.),0.)).xyz); }');
    else {
      f = f.replace('#include <map_fragment>', `${torch} float pat=floor(vPbr.w+.02),gw=min(1.,(vPbr.w-pat)/.9); vec3 wa=abs(vWNrm); vec3 bp=vBind*${kind === 'char' ? '.9' : '.6'}; vec2 gn=texture2D(uGrunge,wa.y>.7?bp.xz:bp.xy+bp.zz*vec2(.71,.37)).rg;
        diffuseColor.rgb*=mix(1.,.52+gn.r,gw)*mix(1.,.8+.4*gn.g,gw); float rgh=clamp(vPbr.x+(gn.r-.5)*.4*gw,.14,1.),mtl=vPbr.y*mix(1.,smoothstep(.2,.45,gn.r),gw*.5); float dn=gn.r*.7+gn.g*.3; if(uDis>0.&&dn<uDis*1.05) discard;`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=${kind === 'cloth' ? 'vec3(0.)' : (kind === 'char' ? '(uHue*vColor.rgb)' : 'vColor.rgb') + '*vPbr.z+uGlow*vPbr.z'};
          float rim=1.-saturate(dot(normal,normalize(vViewPosition))); rim*=rim*rim; totalEmissiveRadiance+=rim*(gTorch*${kind === 'prop' ? '.12' : '.75'}+vec3(.02,.028,.05))*(diffuseColor.rgb*2.+.12)+vec3(1.,.3,.12)*uHit*(.1+1.3*rim); if(uDis>0.) totalEmissiveRadiance+=vec3(3.2,.9,.18)*(1.-smoothstep(0.,.07,dn-uDis*1.05));`);
      if (kind === 'char') f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=clamp(uHue*diffuseColor.rgb,0.,1.);');
    }
    s.fragmentShader = f;
  };
  return m;
}

// 그림자 맵 대신 발밑에 까는 둥근 그림자
export class Blobs {
  constructor(scene) {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; void main(){ float a=1.-smoothstep(.15,1.,length(q)); gl_FragColor=vec4(0.,0.,0.,a*.62); }' });
    this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m, 48); this.m.frustumCulled = false; this.m.renderOrder = -1; this.o = new THREE.Object3D(); scene.add(this.m);
  }
  update(g) { let n = 0; const put = (x, z, r) => { if (n >= 48) return; this.o.position.set(x, 0.025, z); this.o.scale.set(r, 1, r); this.o.updateMatrix(); this.m.setMatrixAt(n++, this.o.matrix); }; const p = g.p; put(p.x, p.z, 0.72 * (1 - Math.min(0.6, (p.y ?? 0) * 0.25))); for (const e of g.enemies) if ((e.hp > 0 || e.t < 1.2) && Math.hypot(e.x - p.x, e.z - p.z) < 24) put(e.x, e.z, e.r * 1.75 * (1 - Math.min(0.5, (e.yo ?? 0) * 0.18))); this.m.count = n; this.m.instanceMatrix.needsUpdate = true; }
}
