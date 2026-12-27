import * as THREE from 'three';
import { G } from './materials.js';
import { rand, TAU, clamp } from './util.js';
import { WORLD } from './dungeon.js';

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
const quad = () => new THREE.PlaneGeometry(1, 1);
const instGeo = (n, attrs) => { const g = new THREE.InstancedBufferGeometry(), q = quad(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n; for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(attrs[k][0], attrs[k][1])); return g; };

export class FX {
  constructor(scene) {
    this.scene = scene; this.level = new THREE.Group(); scene.add(this.level);
    // CPU 파티클 (불꽃, 먼지, 영혼)
    const n = (this.n = 1400); this.pp = new Float32Array(n * 3); this.pc = new Float32Array(n * 4); this.ps = new Float32Array(n); this.pd = Array.from({ length: n }, () => ({ l: 0, m: 1, vx: 0, vy: 0, vz: 0, g: 0, d: 0, s: 0 })); this.pi = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.pc, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aS', new THREE.BufferAttribute(this.ps, 1).setUsage(THREE.DynamicDrawUsage));
    this.uH = { value: 800 };
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { uH: this.uH }, vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 c; void main(){ c=aC; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=min(aS*uH/max(.3,-m.z),uH*.4); gl_Position=projectionMatrix*m; if(aS<=0.) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-d); gl_FragColor=vec4(c.rgb*c.a*a*a*2.,1.); }' })); this.pts.frustumCulled = false; scene.add(this.pts);
    // 떠다니는 먼지: GPU에서만 움직임
    const dn = 260, dp = new Float32Array(dn * 3); for (let i = 0; i < dn * 3; i++) dp[i] = Math.random() * 16;
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({ ...ADD, uniforms: { ...G, uH: this.uH, uC: { value: new THREE.Vector3() } }, vertexShader: 'uniform float uTime,uH,uWorld; uniform vec3 uC; uniform sampler2D uLM; varying vec3 c; void main(){ vec3 p=position+vec3(sin(uTime*.2+position.y),uTime*.07+sin(position.x*3.),cos(uTime*.17+position.x))*.8; p=mod(p-uC,16.)-8.+uC; vec4 m=viewMatrix*vec4(p,1.); float f=smoothstep(8.,3.,-m.z)*smoothstep(.4,1.5,-m.z)*step(0.,p.y); c=(texture2D(uLM,p.xz/uWorld).rgb*.5+.015)*f; gl_PointSize=.03*uH/max(.4,-m.z); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 c; void main(){ float d=max(0.,1.-length(gl_PointCoord-.5)*2.); gl_FragColor=vec4(c*d,1.); }' })); this.dust.frustumCulled = false; scene.add(this.dust);
    // 바닥 표식 / 충격파
    this.decals = Array.from({ length: 22 }, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...ADD, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { k: { value: 0 }, t: { value: 0 }, arc: { value: 3.2 }, c: { value: new THREE.Color() }, a: { value: 1 }, uTime: G.uTime }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; v.y=-v.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 v; uniform float k,t,arc,a,uTime; uniform vec3 c; void main(){ float r=length(v),o=0.;
          if(k<.5){ float an=abs(atan(v.x,v.y)); float ins=smoothstep(arc,arc-.05,an); if(arc>3.1)ins=1.; o=ins*step(r,1.)*(.10+.38*step(r,t)*(.35+.65*r)+.8*smoothstep(.95,.985,r)); }
          else if(k<1.5){ float w=.16*(1.-t)+.03; o=smoothstep(w,0.,abs(r-t))*(1.-t)*1.7+smoothstep(t,0.,r)*.25*(1.-t)*(1.-t); }
          else if(k<2.5){ vec2 q=abs(v); o=step(q.x,1.)*(.12+.4*step((v.y+1.)*.5,t)+.8*smoothstep(.9,.97,q.x)); }
          else { float an=atan(v.x,v.y); float ring=smoothstep(.03,0.,abs(r-.88))+smoothstep(.02,0.,abs(r-.7)); float sp=smoothstep(.25,0.,abs(r-.5-.25*sin(an*6.+uTime*2.)))*.5; o=(ring+sp*(1.-r))*(.8+.2*sin(uTime*3.)); }
          gl_FragColor=vec4(c*o*a,1.); }` }));
      m.visible = false; m.userData = { life: 0, max: 1, fol: null }; m.renderOrder = 1; scene.add(m); return m;
    });
    // 투사체 구체와 검기
    const orbM = () => new THREE.ShaderMaterial({ ...ADD, uniforms: { c: { value: new THREE.Color() }, wave: { value: 0 }, uTime: G.uTime, uGrunge: G.uGrunge, a: { value: 1 } }, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 v; uniform float wave; void main(){ v=uv*2.-1.; if(wave>.5) gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); else { vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*m; } }',
      fragmentShader: `varying vec2 v; uniform vec3 c; uniform float wave,uTime,a; uniform sampler2D uGrunge; void main(){ float o; vec3 q=c;
        if(wave>.5){ float r=length(v*vec2(1.,1.)+vec2(0.,.55)); float n=texture2D(uGrunge,vec2(v.x*.4,v.y*.4-uTime*.8)).r; float b=1.45-r+(n-.5)*.35; o=smoothstep(0.,.12,b)*smoothstep(.65,.0,b)*step(0.,v.y+.6)*smoothstep(1.,.6,abs(v.x)); q+=pow(o,4.)*vec3(.7,.5,.3); o*=2.4; }
        else { float r=length(v); float n=texture2D(uGrunge,v*.25+uTime*.4).r; o=pow(max(0.,1.-r),2.)*(1.+n)+smoothstep(.38,.2,r+(n-.5)*.15)*1.6; q+=smoothstep(.25,.05,r)*.8; }
        gl_FragColor=vec4(q*o*a,1.); }` });
    this.orbs = Array.from({ length: 34 }, () => { const m = new THREE.Mesh(quad(), orbM()); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    this.trails = [];
    // 번개: 꺾인 띠 두 겹
    this.bolts = Array.from({ length: 14 }, () => { const n = 12, g = new THREE.BufferGeometry(), ix = []; for (let q = 0; q < 2; q++) for (let i = 0; i < n - 1; i++) { const k = (q * n + i) * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } const e = new Float32Array(n * 4); for (let i = 0; i < e.length; i++) e[i] = i % 2 ? 1 : -1; g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1)); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, a: { value: 1 } }, vertexShader: 'attribute float aE; varying float e; void main(){ e=aE; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float e; uniform vec3 c; uniform float a; void main(){ float d=1.-abs(e); gl_FragColor=vec4((c*d*d*2.2+vec3(1.)*smoothstep(.72,.95,d)*3.)*a,1.); }' })); m.visible = false; m.frustumCulled = false; m.userData.t = 0; scene.add(m); return m; });
  }
  bolt(x0, y0, z0, x1, y1, z1, c, w = 0.16) {
    const m = this.bolts.find((q) => !q.visible) ?? this.bolts[0], p = m.geometry.attributes.position, n = 12, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz) || 1, J = Math.min(0.45, L * 0.07), h = Math.hypot(dx, dz), sx = h > 0.05 ? -dz / h : 1, sz = h > 0.05 ? dx / h : 0; const ux = h > 0.05 ? 0 : 0, uy = h > 0.05 ? 1 : 0, uz = h > 0.05 ? 0 : 1;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), e = Math.sin(t * Math.PI) > 0.01 ? 1 : 0, a = rand(-J, J) * e, b = rand(-J, J) * e, x = x0 + dx * t + sx * a + ux * b, y = y0 + dy * t + uy * b, z = z0 + dz * t + sz * a + uz * b; for (let k = 0; k < 2; k++) { p.setXYZ(i * 2 + k, x + sx * w * (k * 2 - 1), y, z + sz * w * (k * 2 - 1)); p.setXYZ((n + i) * 2 + k, x + ux * w * (k * 2 - 1), y + uy * w * (k * 2 - 1), z + uz * w * (k * 2 - 1)); } }
    p.needsUpdate = true; m.visible = true; m.userData.t = 0.26; m.material.uniforms.c.value.set(c); m.material.uniforms.a.value = 1; }
  // 불꽃과 불빛 번짐
  fires(f) {
    const n = f.length, a = new Float32Array(n * 4), c = new Float32Array(n * 3); f.forEach((q, i) => { a.set([q.x, q.y, q.z, q.s], i * 4); c.set([q.c.r, q.c.g, q.c.b], i * 3); });
    const geo = () => instGeo(n, { aP: [a, 4], aC: [c, 3] }); const U = { uTime: G.uTime, uGrunge: G.uGrunge };
    const flame = new THREE.Mesh(geo(), new THREE.ShaderMaterial({ ...ADD, uniforms: U, vertexShader: `attribute vec4 aP; attribute vec3 aC; varying vec2 v; varying vec3 c; varying float s; void main(){ v=uv; s=fract(aP.x*.37+aP.z*.71); vec3 d=cameraPosition-aP.xyz; c=aC*smoothstep(.8,2.6+aP.w,length(d)); vec3 r=normalize(vec3(d.z,0.,-d.x)+1e-4); vec3 p=aP.xyz+r*position.x*aP.w*1.1+vec3(0.,(uv.y-.12)*aP.w*1.75,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 v; varying vec3 c; varying float s; uniform float uTime; uniform sampler2D uGrunge; void main(){ float y=v.y; float n=texture2D(uGrunge,vec2(v.x*.22+s,y*.2-uTime*.42+s)).r, n2=texture2D(uGrunge,vec2(v.x*.5-s,y*.42-uTime*.75)).r; float x=(v.x-.5)*2.+(n-.5)*1.5*y+sin(uTime*5.+s*20.+y*5.)*.07*y; float w=.62*sqrt(clamp(y*5.,0.,1.))*pow(max(0.,1.-y),.75); float b=w-abs(x)+(n2-.55)*.5*y; float o=smoothstep(0.,.32,b)*smoothstep(1.,.75,y); vec3 q=mix(c*c*1.1,c*1.5+.12,smoothstep(.05,.3,b)); q=mix(q,vec3(1.,.93,.75)*1.6*min(1.,dot(c,vec3(1.4))),smoothstep(.22,.5,b)*(1.-y)); gl_FragColor=vec4(q*o*2.3,1.); }` })); flame.frustumCulled = false; this.level.add(flame);
    const halo = new THREE.Mesh(geo(), new THREE.ShaderMaterial({ ...ADD, uniforms: U, vertexShader: `attribute vec4 aP; attribute vec3 aC; varying vec2 v; varying vec3 c; void main(){ v=uv*2.-1.; vec4 m=viewMatrix*vec4(aP.xyz+vec3(0.,aP.w*.35,0.),1.); float d=-m.z; c=aC*smoothstep(34.,10.,d)*smoothstep(1.,4.5,d); m.xy+=position.xy*aP.w*7.5; m.z+=.3; gl_Position=projectionMatrix*m; }`, fragmentShader: 'varying vec2 v; varying vec3 c; void main(){ float d=max(0.,1.-length(v)); gl_FragColor=vec4(c*d*d*d*.26,1.); }' })); halo.frustumCulled = false; this.level.add(halo);
  }
  setLevel(d) { // 층마다 바뀌는 불꽃, 불티, 빛기둥
    this.level.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.level.clear(); const f = d.flames; this.fires(f); this.dust.visible = !d.theme.out;
    const big = f.filter((q) => q.s > 0.3), k = 7, e = new Float32Array(big.length * k * 4), ec = new Float32Array(big.length * k * 3); big.forEach((q, i) => { for (let j = 0; j < k; j++) { e.set([q.x, q.y, q.z, Math.random()], (i * k + j) * 4); ec.set([q.c.r, q.c.g, q.c.b], (i * k + j) * 3); } });
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(big.length * k * 3), 3)); eg.setAttribute('aP', new THREE.BufferAttribute(e, 4)); eg.setAttribute('aC', new THREE.BufferAttribute(ec, 3));
    const em = new THREE.Points(eg, new THREE.ShaderMaterial({ ...ADD, uniforms: { uTime: G.uTime, uH: this.uH }, vertexShader: 'attribute vec4 aP; attribute vec3 aC; uniform float uTime,uH; varying vec3 c; void main(){ float t=fract(aP.w+uTime*(.22+.18*fract(aP.w*7.))); float a=aP.w*40.; vec3 p=aP.xyz+vec3(sin(a+t*5.)*.32*t,t*1.9,cos(a*1.7+t*4.)*.32*t); vec4 m=viewMatrix*vec4(p,1.); c=aC*(1.-t)*smoothstep(0.,.1,t)*3.; gl_PointSize=.035*uH/max(.4,-m.z); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 c; void main(){ float d=max(0.,1.-length(gl_PointCoord-.5)*2.); gl_FragColor=vec4(c*d*d,1.); }' })); em.frustumCulled = false; this.level.add(em);
    for (const s of d.shafts) this.shaft(s, d.theme.accent);
  }
  shaft(s, color, k = 1) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 0.55, s.r, 6.3, 28, 1, true), new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color).multiplyScalar(k) }, uTime: G.uTime, uGrunge: G.uGrunge }, vertexShader: 'varying vec3 n,e; varying vec2 v; void main(){ v=uv; vec4 m=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-m.xyz; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 n,e; varying vec2 v; uniform vec3 c; uniform float uTime; uniform sampler2D uGrunge; void main(){ float f=abs(dot(normalize(n),normalize(e))); float g=texture2D(uGrunge,vec2(v.x*2.,v.y*.12+uTime*.008)).r; gl_FragColor=vec4(c*pow(f,2.2)*(.05+.12*v.y)*(.35+1.2*g)*smoothstep(1.,3.5,length(e))*smoothstep(1.,.72,v.y),1.); }' }));
      m.position.set(s.x, 3.15, s.z); this.level.add(m); return m;
  }
  spawn(x, y, z, o) { const i = this.pi; this.pi = (i + 1) % this.n; const d = this.pd[i]; this.pp.set([x, y, z], i * 3); d.l = d.m = o.life; d.vx = o.vx; d.vy = o.vy; d.vz = o.vz; d.g = o.g ?? 0; d.d = o.drag ?? 1; d.s = o.size; const c = o.c; this.pc.set([c.r, c.g, c.b, 1], i * 4); }
  burst(x, y, z, n, c, o = {}) { c = c.isColor ? c : new THREE.Color(c); const sp = o.speed ?? 4; for (let i = 0; i < n; i++) { const a = rand(0, TAU), u = rand(-0.4, 1), s = sp * rand(0.3, 1), h = Math.sqrt(Math.max(0, 1 - u * u)); this.spawn(x + rand(-1, 1) * (o.sp ?? 0.05), y + rand(-1, 1) * (o.sp ?? 0.05), z + rand(-1, 1) * (o.sp ?? 0.05), { vx: Math.cos(a) * h * s + (o.dx ?? 0), vy: u * s * (o.up ?? 1), vz: Math.sin(a) * h * s + (o.dz ?? 0), life: rand(0.5, 1) * (o.life ?? 0.5), g: o.g ?? 9, drag: o.drag ?? 1.5, size: rand(0.5, 1) * (o.size ?? 0.07), c }); } }
  decal(kind, x, z, r, time, color, o = {}) { // 0 원/부채꼴, 1 충격파, 2 직선, 3 문양
    const m = this.decals.find((q) => !q.visible) ?? this.decals[0], u = m.material.uniforms; m.visible = true; m.position.set(x, 0.045, z); m.rotation.y = o.ry ?? 0; m.scale.set(o.w ?? r, 1, r); u.k.value = kind; u.t.value = 0; u.arc.value = o.arc ?? 3.2; u.c.value.set(color).multiplyScalar(o.i ?? 1.2); u.a.value = 1; m.userData.life = 0; m.userData.max = time; return m;
  }
  orb(c, size, wave = false) { const m = this.orbs.find((q) => !q.visible); if (!m) return null; m.visible = true; m.scale.setScalar(size); m.rotation.set(0, 0, 0); m.material.uniforms.c.value.set(c).multiplyScalar(1.5); m.material.uniforms.wave.value = wave ? 1 : 0; m.material.uniforms.a.value = 1; return m; }
  trail(c) { const t = new Trail(this.scene, c); this.trails.push(t); return t; }
  dropTrail(t) { const i = this.trails.indexOf(t); if (i >= 0) this.trails.splice(i, 1); t.dispose(); }
  clear() { for (const m of [...this.decals, ...this.orbs, ...this.bolts]) m.visible = false; this.pd.forEach((d) => (d.l = 0)); this.ps.fill(0); }
  update(dt, cam) {
    const { pp, pc, ps, pd } = this;
    for (let i = 0; i < this.n; i++) { const d = pd[i]; if (d.l <= 0) continue; d.l -= dt; if (d.l <= 0) { ps[i] = 0; continue; } const j = i * 3, k = Math.max(0, 1 - d.d * dt); d.vx *= k; d.vz *= k; d.vy = d.vy * k - d.g * dt; pp[j] += d.vx * dt; pp[j + 1] += d.vy * dt; pp[j + 2] += d.vz * dt; if (pp[j + 1] < 0.03 && d.g > 0) { pp[j + 1] = 0.03; d.vy *= -0.35; } const f = d.l / d.m; ps[i] = d.s * (0.4 + 0.6 * f); pc[i * 4 + 3] = Math.min(1, f * 2); }
    const a = this.pts.geometry.attributes; a.position.needsUpdate = a.aC.needsUpdate = a.aS.needsUpdate = true;
    for (const m of this.decals) if (m.visible) { const u = m.userData; u.life += dt; const t = u.life / u.max; if (t >= 1) m.visible = false; else m.material.uniforms.t.value = t; }
    for (const m of this.bolts) if (m.visible) { m.userData.t -= dt; if (m.userData.t <= 0) m.visible = false; else m.material.uniforms.a.value = Math.min(1, m.userData.t / 0.18) * rand(0.75, 1); }
    this.dust.material.uniforms.uC.value.copy(cam.position);
    for (const t of this.trails) t.update(dt);
  }
}

// 무기 궤적
const N = 48, KEEP = 16; // 표본 사이를 곡선으로 보간해 각지지 않게 한다
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
class Trail {
  constructor(scene, c) {
    this.pos = new Float32Array(N * 6); this.al = new Float32Array(N * 2); this.n = 0; this.on = false; this.pts = []; const ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aA', new THREE.BufferAttribute(this.al, 1)); const e = new Float32Array(N * 2); for (let i = 0; i < N; i++) e[i * 2 + 1] = 1; g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(c) } }, vertexShader: 'attribute float aA,aE; varying float a,e; void main(){ a=aA; e=aE; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float a,e; uniform vec3 c; void main(){ float s=.55+.45*sin(e*46.)*sin(e*17.+1.); float o=a*(e*e*e*(.35+.65*s)+smoothstep(.86,.97,e)*.9); gl_FragColor=vec4((c*c*1.5+vec3(1.,.8,.55)*smoothstep(.88,1.,e)*a*1.4)*o,1.); }' })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  push(a, b) { if (this.pts[0]?.a.distanceTo(a) > 3) this.pts.length = 0; // 순간이동하면 궤적을 끊는다
    this.pts.unshift({ a: a.clone(), b: b.clone(), t: 0 }); if (this.pts.length > KEEP) this.pts.pop(); }
  update(dt) { for (const p of this.pts) p.t += dt; while (this.pts.length && this.pts.at(-1).t > 0.17) this.pts.pop(); const n = this.pts.length; this.mesh.visible = n > 1; if (n < 2) return; for (let i = 0; i < N; i++) { const u = i / (N - 1) * (n - 1), k = Math.min(n - 2, Math.floor(u)), t = u - k, q = this.pts, p0 = q[Math.max(0, k - 1)], p1 = q[k], p2 = q[k + 1], p3 = q[Math.min(n - 1, k + 2)]; ['x', 'y', 'z'].forEach((c, j) => { this.pos[i * 6 + j] = cr(p0.a[c], p1.a[c], p2.a[c], p3.a[c], t); this.pos[i * 6 + 3 + j] = cr(p0.b[c], p1.b[c], p2.b[c], p3.b[c], t); }); this.al[i * 2] = this.al[i * 2 + 1] = clamp(1 - (p1.t + (p2.t - p1.t) * t) / 0.17, 0, 1) * (1 - i / (N - 1)); } this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.aA.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
