// 외부 이미지 없이 GPU에서 한 번만 구워 쓰는 타일링 텍스처
import * as THREE from 'three';

const NOISE = /* glsl */`
precision highp float;
varying vec2 vUv;
layout(location = 1) out vec4 outB;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ return vec2(h21(p),h21(p+71.7)); }
float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=mod(i,per),b=mod(i+1.,per);
  return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y); }
float fbm(vec2 uv,float per,int oct){ float s=0.,a=.5,t=0.; for(int i=0;i<oct;i++){ s+=a*vn(uv*per+float(i)*13.,per); t+=a; a*=.5; per*=2.; } return s/t; }
// 금 간 자국: 보로노이 경계
float crack(vec2 uv,float per){ vec2 p=uv*per,i=floor(p),f=fract(p); float a=8.,b=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); float d=length(g+h22(c)-f); if(d<a){b=a;a=d;}else if(d<b)b=d; }
  return b-a; }
// 폭이 불규칙한 석재 블록. x=모서리까지 거리, yz=블록 ID
vec3 blocks(vec2 uv,vec2 n,float jit,vec2 gap){ float r=floor(uv.y*n.y),fy=fract(uv.y*n.y);
  float x=uv.x*n.x+h21(vec2(mod(r,n.y),7.))*1.; float c=floor(x);
  float l=c+(h21(vec2(mod(c,n.x),r+3.))-.5)*jit, rr=c+1.+(h21(vec2(mod(c+1.,n.x),r+3.))-.5)*jit;
  if(x<l){c-=1.; rr=l; l=c+(h21(vec2(mod(c,n.x),r+3.))-.5)*jit;} else if(x>rr){c+=1.; l=rr; rr=c+1.+(h21(vec2(mod(c+1.,n.x),r+3.))-.5)*jit;}
  float d=min(min(x-l,rr-x)/n.x,min(fy,1.-fy)/n.y);
  return vec3(d,mod(c,n.x),r); }
`;
const FLOOR = /* glsl */`
vec3 id;
float H(vec2 uv){ vec2 w=(vec2(fbm(uv,14.,3),fbm(uv+.37,14.,3))-.5)*.009;
  id=blocks(fract(uv+w),vec2(4.,5.),.45,vec2(0.)); float r=h21(id.yz+1.);
  float e=smoothstep(.002,.017,id.x+(fbm(uv,40.,3)-.5)*.010);
  float body=.72+.22*r+.10*(fbm(uv,9.,4)-.5)+.09*(fbm(uv,64.,4)-.5);
  body+=(h21(id.yz+5.)-.5)*.12*(fract(uv.x*4.)-.5);
  float ck=crack(uv+w*2.,7.); float on=step(.62,h21(id.yz+9.))*smoothstep(.4,.6,fbm(uv,5.,2));
  body-=on*.35*(1.-smoothstep(.0,.045,ck));
  body-=.25*smoothstep(.66,.8,fbm(uv+.6,22.,3));
  return mix(.18+.12*fbm(uv,50.,3),body,e); }
void main(){ vec2 uv=vUv; float E=1./1024.; float hx=H(uv+vec2(E,0.)),hy=H(uv+vec2(0.,E)),h=H(uv);
  float r=h21(id.yz+2.),f=fbm(uv,6.,5),g=fbm(uv+.2,90.,2);
  vec3 c=mix(vec3(.21,.19,.175),vec3(.36,.325,.29),r*.65+f*.35); c=mix(c,vec3(.25,.265,.29),step(.7,h21(id.yz+4.))*.7);
  c*=.72+.5*f; c*=.86+.28*g; float cav=smoothstep(.2,.72,h); c*=mix(.47,1.,cav);
  float moss=smoothstep(.56,.72,fbm(uv+.8,5.,5))*(1.-cav*.75); c=mix(c,vec3(.085,.105,.05),moss*.6);
  float wet=smoothstep(.50,.66,fbm(uv+.45,3.,4)); float ro=mix(.86,.62,r*.5)+.12*(g-.5); ro=mix(ro,.24,wet*.8); c*=1.-.28*wet;
  outA=vec4(sqrt(c),1.); outB=vec4(vec2(h-hx,h-hy)*(7.5-3.*wet)*.5+.5,ro,cav); }`;
const WALL = /* glsl */`
vec3 id;
float H(vec2 uv){ vec2 w=(vec2(fbm(uv,18.,3),fbm(uv+.37,18.,3))-.5)*.012;
  id=blocks(fract(uv+w),vec2(5.,8.),.5,vec2(0.)); float r=h21(id.yz+1.);
  float e=smoothstep(.0015,.016,id.x+(fbm(uv,44.,3)-.5)*.013);
  float body=.6+.38*r+.2*(fbm(uv,12.,4)-.5)+.14*(fbm(uv,60.,4)-.5);
  float ck=crack(uv+w*3.,6.); body-=step(.72,h21(id.yz+9.))*.3*(1.-smoothstep(0.,.05,ck));
  body-=.3*smoothstep(.62,.78,fbm(uv+.3,26.,3));
  return mix(.12+.12*fbm(uv,60.,3),body,e); }
void main(){ vec2 uv=vUv; float E=1./1024.; float hx=H(uv+vec2(E,0.)),hy=H(uv+vec2(0.,E)),h=H(uv);
  float r=h21(id.yz+2.),f=fbm(uv,5.,5),g=fbm(uv+.2,100.,2);
  vec3 c=mix(vec3(.20,.18,.165),vec3(.37,.325,.285),r*.6+f*.4); c=mix(c,vec3(.24,.25,.275),step(.72,h21(id.yz+4.))*.7);
  c*=.7+.55*f; c*=.84+.32*g; float cav=smoothstep(.15,.6,h); c*=mix(.46,1.,cav);
  float st=fbm(vec2(uv.x*1.,uv.y*.25+.1),12.,4); c*=mix(1.,.62,smoothstep(.55,.75,st));
  float ro=.80+.16*(g-.5)-.12*r;
  outA=vec4(sqrt(c),1.); outB=vec4(vec2(h-hx,h-hy)*7.*.5+.5,ro,cav); }`;
const STONE = /* glsl */`
float H(vec2 uv){ float b=.7+.16*(fbm(uv,6.,5)-.5)+.12*(fbm(uv,50.,4)-.5); b-=.14*smoothstep(.62,.80,fbm(uv+.3,18.,4));
  b-=.25*(1.-smoothstep(0.,.03,crack(uv+(fbm(uv,16.,3)-.5)*.05,4.)))*smoothstep(.45,.6,fbm(uv+.1,4.,3)); return b; }
void main(){ vec2 uv=vUv; float E=1./1024.; float hx=H(uv+vec2(E,0.)),hy=H(uv+vec2(0.,E)),h=H(uv);
  float f=fbm(uv,5.,5),g=fbm(uv+.2,90.,2); vec3 c=mix(vec3(.23,.215,.2),vec3(.40,.365,.33),f); c*=.82+.36*g; float cav=smoothstep(.35,.68,h); c*=mix(.72,1.,cav);
  outA=vec4(sqrt(c),1.); outB=vec4(vec2(h-hx,h-hy)*7.*.5+.5,.74+.2*(g-.5),cav); }`;
const GRUNGE = /* glsl */`
void main(){ vec2 uv=vUv; float s=0.; for(int i=0;i<3;i++){ float k=float(i); s+=smoothstep(.72,.95,vn(vec2(uv.x*(90.+k*30.),uv.y*(4.+k)+k*7.),1e5))*.4; }
  outA=vec4(fbm(uv,5.,6),fbm(uv+.4,60.,3),clamp(s,0.,1.),crack(uv,9.)); outB=vec4(0.); }`;

export function bakeTextures(renderer, size = 2048) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const scene = new THREE.Scene(); scene.add(quad);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const bake = (body, s) => {
    const rt = new THREE.WebGLRenderTarget(s, s, {
      count: 2, depthBuffer: false, generateMipmaps: true, anisotropy: aniso,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    });
    quad.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: NOISE.replace('varying vec2', 'in vec2').replace('layout(location = 1)', 'layout(location = 0) out vec4 outA;\nlayout(location = 1)') + body,
    });
    // 한 번에 그리면 약한 그래픽칩이 멈출 수 있어 띠로 나눠 그린다
    const B = 8; for (const t of rt.textures) t.generateMipmaps = false; rt.scissorTest = true; const ac = renderer.autoClear; renderer.autoClear = false;
    for (let i = 0; i < B; i++) { rt.scissor.set(0, i * s / B, s, s / B); if (i === B - 1) for (const t of rt.textures) t.generateMipmaps = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.getContext().flush(); }
    renderer.setRenderTarget(null); renderer.autoClear = ac;
    quad.material.dispose();
    return rt.textures;
  };
  const [floorA, floorB] = bake(FLOOR, size);
  const [wallA, wallB] = bake(WALL, size);
  const [stoneA, stoneB] = bake(STONE, size / 2);
  const [grunge] = bake(GRUNGE, 1024);
  quad.geometry.dispose();
  return { floorA, floorB, wallA, wallB, stoneA, stoneB, grunge };
}
