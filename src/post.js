// HDR 렌더 → 블룸 → 톤매핑/색보정. NaN·무한대 픽셀을 첫 단계에서 제거해 검은 점멸을 막는다.
import * as THREE from 'three';
import { LITE } from './lite.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const SAFE = 'vec3 safe(vec3 c){ return (c.r>=0.&&c.g>=0.&&c.b>=0.)?min(c,vec3(24.)):vec3(0.); }\n';

export class Post {
  constructor(renderer) {
    this.r = renderer; this.scale = 1; this.samples = 4; const L = LITE.on, X = renderer.extensions; this.n = L ? 4 : 6; this.type = X.has('EXT_color_buffer_float') || X.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    const t = { value: null }, px = { value: new THREE.Vector2() };
    this.down = mk(SAFE + (L ? `uniform sampler2D t; uniform vec2 px; uniform float first;
      void main(){ vec3 s=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.); vec3 c=safe(texture2D(t,vUv+o*px).rgb); float k=1.; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.2,l); k/=1.+l; } s+=c*k; w+=k; } gl_FragColor=vec4(s/w,1.); }` : `uniform sampler2D t; uniform vec2 px; uniform float first;
      void main(){ vec3 s=vec3(0.); float w=0.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 c=safe(texture2D(t,vUv+vec2(x,y)*px).rgb); float k=(2.-abs(float(x)))*(2.-abs(float(y)));
          if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.2,l); k/=1.+l; } s+=c*k; w+=k; }
        gl_FragColor=vec4(s/w,1.); }`), { t, px, first: { value: 0 } });
    this.up = mk(L ? 'uniform sampler2D t; uniform vec2 px; void main(){ gl_FragColor=vec4((texture2D(t,vUv+px*.75).rgb+texture2D(t,vUv-px*.75).rgb+texture2D(t,vUv+px*vec2(.75,-.75)).rgb+texture2D(t,vUv+px*vec2(-.75,.75)).rgb)*.25*.95,1.); }' : `uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 s=texture2D(t,vUv).rgb*4.; s+=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*2.;
        s+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb; gl_FragColor=vec4(s/16.*.85,1.); }`, { t, px });
    this.up.blending = THREE.CustomBlending; this.up.blendSrc = THREE.OneFactor; this.up.blendDst = THREE.OneFactor; this.up.transparent = true;
    this.out = mk(SAFE + `uniform sampler2D t,b; uniform float sat,vig,hurt,expo,fade,heal; uniform vec2 px;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec3 c=safe(texture2D(t,vUv).rgb);
        // 해상도를 낮췄을 때도 또렷하게 보이도록 가벼운 샤프닝
        ${L ? '' : `vec3 n=safe(texture2D(t,vUv+vec2(px.x,0.)).rgb)+safe(texture2D(t,vUv-vec2(px.x,0.)).rgb)+safe(texture2D(t,vUv+vec2(0.,px.y)).rgb)+safe(texture2D(t,vUv-vec2(0.,px.y)).rgb);`}
        ${L ? `{ vec3 W=vec3(.3,.59,.11); float a=dot(safe(texture2D(t,vUv+px*vec2(-.5,-.5)).rgb),W),b2=dot(safe(texture2D(t,vUv+px*vec2(.5,.5)).rgb),W),c2=dot(safe(texture2D(t,vUv+px*vec2(.5,-.5)).rgb),W),d2=dot(safe(texture2D(t,vUv+px*vec2(-.5,.5)).rgb),W); vec2 g=vec2(a+c2-d2-b2,b2+c2-a-d2); float m=max(max(a,b2),max(c2,d2)),q0=min(min(a,b2),min(c2,d2)); if(m-q0>.06*(m+.1)){ g=vec2(g.x,g.y); vec2 dr=normalize(g+1e-5)*px*.75; c=(safe(texture2D(t,vUv+dr).rgb)+safe(texture2D(t,vUv-dr).rgb))*.5; } else c=max(c+clamp(dot(c,W)-(a+b2+c2+d2)*.25,-.05,.05)*1.2,0.); }` : 'c=max(c+clamp(c-n*.25,-.06,.06)*.42,0.);'}
        c+=safe(texture2D(b,vUv).rgb)*.16; c=aces(c*expo); c=mix(c,c*c*(3.-2.*c),.16);
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat); c=mix(c,c*mix(vec3(.95,1.,1.05),vec3(.93,.99,1.10),step(1.,sat)),(1.-smoothstep(0.,.35,l))*.6); c=mix(c*vec3(1.03,1.005,.95),c,step(1.,sat));
        vec2 q=vUv-.5; float v=dot(q,q); c*=1.-v*vig; c=mix(c,vec3(.45,.01,.005),clamp(hurt,0.,1.)*smoothstep(.12,.5,v)); c+=vec3(.05,.3,.12)*heal*smoothstep(.1,.5,v);
        c=pow(c*fade,vec3(1./2.2));
        c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
        gl_FragColor=vec4(c,1.); }`, { t, b: { value: null }, px, hurt: { value: 0 }, heal: { value: 0 }, expo: { value: 1.05 }, fade: { value: 1 }, vig: { value: 0.72 }, sat: { value: 1.12 } });
    this.t = t; this.px = px;
  }
  resize(w, h) {
    this.main?.dispose(); this.mips?.forEach((m) => m.dispose());
    w = Math.max(320, Math.round(w)); h = Math.max(180, Math.round(h));
    this.main = new THREE.WebGLRenderTarget(w, h, { type: this.type, samples: this.samples, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.mips = [];
    if (LITE.on) { w >>= 1; h >>= 1; } // 저사양은 1/4 크기에서 번짐을 시작한다
    for (let i = 0; i < this.n; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push(new THREE.WebGLRenderTarget(w, h, { type: this.type, depthBuffer: false })); }
  }
  pass(mat, src, dst, clear = true) {
    this.quad.material = mat; this.t.value = src.texture; this.px.value.set(1 / src.width, 1 / src.height);
    this.r.setRenderTarget(dst); const a = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = a;
  }
  render(scene, camera) {
    const r = this.r;
    r.setRenderTarget(this.main); r.render(scene, camera);
    let src = this.main;
    for (let i = 0; i < this.n; i++) { this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, src, this.mips[i]); src = this.mips[i]; }
    for (let i = this.n - 1; i > 0; i--) this.pass(this.up, this.mips[i], this.mips[i - 1], false);
    this.out.uniforms.b.value = this.mips[0].texture;
    this.pass(this.out, this.main, null);
  }
}
