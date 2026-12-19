/* Modelo 3D articulado: esqueleto con articulaciones, músculos que se estiran entre huesos,
   animación de ejercicios con equipamiento y colores por función muscular. */
window.Model3D = function (T, o) {
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const va = a => V(a[0], a[1], a[2]);
  const R = Math.PI / 180;
  const canvas = o.canvas, stage = o.stage;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(30, 1, 0.05, 40);
  scene.add(new T.HemisphereLight(0xf2ece6, 0x2a2d33, 0.75));
  const key = new T.DirectionalLight(0xffffff, 0.95); key.position.set(2.5, 4, 3.5); scene.add(key);
  const fill = new T.DirectionalLight(0xc8d6ff, 0.35); fill.position.set(-3, 1.5, 2); scene.add(fill);
  const rim = new T.DirectionalLight(0xffb0a6, 0.6); rim.position.set(-1.5, 2.5, -4); scene.add(rim);

  /* ---------- Texturas ---------- */
  function fiberTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 2) {
      const v = 175 + Math.floor(Math.random() * 80);
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1 + Math.random() * 2, 128);
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(4, 1);
    return t;
  }
  const fib = fiberTex();
  const COL = { deep: 0x55211d, nat: 0xb2443a, sel: 0xff4637, clay: 0x6b5652, bone: 0xbdb3a6, tendon: 0xe7dccb,
    ag: 0xff3b30, sy: 0xffa51f, es: 0x9b82ff, an: 0x2f8cff, metal: 0x8e959e, pad: 0x26292f, dark: 0x3a3f47 };
  const mDeep = new T.MeshStandardMaterial({ color: COL.deep, roughness: 0.7, map: fib, bumpMap: fib, bumpScale: 0.004 });
  const mBone = new T.MeshStandardMaterial({ color: COL.bone, roughness: 0.55 });
  const mTendon = new T.MeshStandardMaterial({ color: COL.tendon, roughness: 0.4 });
  const mMetal = new T.MeshStandardMaterial({ color: COL.metal, roughness: 0.35, metalness: 0.6 });
  const mPad = new T.MeshStandardMaterial({ color: COL.pad, roughness: 0.8 });
  const mDark = new T.MeshStandardMaterial({ color: COL.dark, roughness: 0.5, metalness: 0.3 });
  const mCable = new T.MeshBasicMaterial({ color: 0xd8dde3 });

  /* ---------- Geometrías ---------- */
  const gSph = new T.SphereGeometry(1, 32, 22);
  const gBelly = (function () {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, s = Math.pow(Math.sin(Math.PI * t), 0.75);
      pts.push(new T.Vector2(0.16 + 0.84 * s, -t));
    }
    pts[0].x = 0.001; pts[16].x = 0.001;
    pts.splice(1, 0, new T.Vector2(0.14, -0.005)); pts.splice(pts.length - 1, 0, new T.Vector2(0.14, -0.995));
    pts.reverse();
    const g = new T.LatheGeometry(pts, 20); g.computeVertexNormals(); return g;
  })();
  const gCyl = new T.CylinderGeometry(1, 1, 1, 16); gCyl.translate(0, 0.5, 0);
  const gCylC = new T.CylinderGeometry(1, 1, 1, 18);
  const gBox = new T.BoxGeometry(1, 1, 1);

  /* ---------- Esqueleto ---------- */
  const body = new T.Group(); scene.add(body);
  const grp = (parent, p) => { const g = new T.Group(); g.position.set(p[0], p[1], p[2]); parent.add(g); return g; };
  /* Medidas tomadas de human-muscle-rig (escala 1,04) para que el esqueleto calce con el modelo anatómico. */
  const root = grp(body, [0, 0.966, 0]);
  const spine = grp(root, [0, 0.0565, 0.037]);
  const chest = grp(spine, [0, 0.227, -0.004]);
  const neck = grp(chest, [0, 0.248, 0.01]);
  const B = { root, spine, chest, neck };
  [1, -1].forEach(s => {
    const k = s > 0 ? 'L' : 'R';
    B['ua' + k] = grp(chest, [s * 0.1675, 0.195, 0.0065]);
    B['fa' + k] = grp(B['ua' + k], [0, -0.282, 0]);
    B['th' + k] = grp(root, [s * 0.091, -0.045, 0.044]);
    B['sh' + k] = grp(B['th' + k], [0, -0.439, 0]);
    B['ft' + k] = grp(B['sh' + k], [0, -0.415, 0]);
  });
  const L1 = 0.282, L2 = 0.33, T1 = 0.439, T2 = 0.415, GRIP = V(0, -0.33, 0);
  const own = [];

  function ell(parent, p, s, mat, rot) {
    const m = new T.Mesh(gSph, mat); m.position.set(p[0], p[1], p[2]); m.scale.set(s[0], s[1], s[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]); parent.add(m); own.push(m); return m;
  }
  function seg(parent, a, b, r, mat) {
    const A = va(a), Bv = va(b), m = new T.Mesh(gSph, mat);
    m.position.copy(A).add(Bv).multiplyScalar(0.5);
    m.scale.set(r, A.distanceTo(Bv) / 2, r);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), Bv.clone().sub(A).normalize());
    parent.add(m); own.push(m); return m;
  }
  /* Capa profunda y huesos visibles */
  ell(root, [0, -0.01, 0], [0.152, 0.105, 0.10], mDeep);
  ell(spine, [0, 0.11, 0], [0.125, 0.14, 0.09], mDeep);
  ell(chest, [0, 0.10, -0.005], [0.145, 0.185, 0.105], mDeep);
  ell(chest, [0, 0.20, -0.01], [0.175, 0.06, 0.08], mDeep);
  ell(neck, [0, 0.03, -0.005], [0.048, 0.075, 0.048], mDeep);
  ell(neck, [0, 0.155, 0.012], [0.078, 0.1, 0.09], mBone);
  ell(neck, [0, 0.095, 0.04], [0.064, 0.05, 0.06], mBone);
  [1, -1].forEach(s => {
    const k = s > 0 ? 'L' : 'R';
    seg(B['ua' + k], [0, 0.0, 0], [0, -0.28, 0], 0.036, mDeep);
    ell(B['fa' + k], [0, 0, -0.008], [0.03, 0.03, 0.03], mBone);
    seg(B['fa' + k], [0, -0.02, 0], [0, -0.25, 0], 0.03, mDeep);
    ell(B['fa' + k], [0, -0.31, 0.004], [0.028, 0.055, 0.017], mBone);
    ell(B['fa' + k], [s * 0.022, -0.29, 0.016], [0.011, 0.028, 0.011], mBone, [0.3, 0, s * -0.4]);
    seg(B['th' + k], [0, -0.01, 0], [0, -0.42, 0], 0.07, mDeep);
    ell(B['sh' + k], [0, 0.012, 0.047], [0.03, 0.034, 0.016], mBone);
    seg(B['sh' + k], [0, -0.02, 0], [0, -0.40, 0], 0.038, mDeep);
    ell(B['ft' + k], [0, -0.04, 0.055], [0.044, 0.03, 0.11], mBone);
    ell(B['ft' + k], [0, -0.035, -0.035], [0.034, 0.034, 0.04], mBone);
  });

  /* ---------- Músculos que se estiran entre dos puntos ---------- */
  const MS = [
    ['pecho', 'chest', [0.05, 0.205, 0.095], 'ua', [0, -0.07, 0.035], 0.046, 0.021, [0, 0.2, 1]],
    ['pecho', 'chest', [0.025, 0.13, 0.115], 'ua', [0, -0.085, 0.03], 0.06, 0.027, [0, 0, 1]],
    ['pecho', 'chest', [0.05, 0.035, 0.105], 'ua', [0, -0.095, 0.025], 0.046, 0.021, [0, -0.2, 1]],
    ['dant', 'chest', [0.13, 0.215, 0.055], 'ua', [0.022, -0.14, 0.018], 0.036, 0.03, [0.4, 0, 1]],
    ['dlat', 'chest', [0.205, 0.235, 0.0], 'ua', [0.032, -0.14, 0.0], 0.04, 0.033, [1, 0.2, 0]],
    ['dpost', 'chest', [0.13, 0.215, -0.07], 'ua', [0.022, -0.14, -0.018], 0.036, 0.03, [0.4, 0, -1]],
    ['bic', 'chest', [0.175, 0.18, 0.04], 'fa', [0, -0.035, 0.018], 0.03, 0.029, [0, 0, 1]],
    ['tri', 'chest', [0.165, 0.165, -0.045], 'fa', [0, 0.025, -0.022], 0.031, 0.029, [0, 0, -1]],
    ['tri', 'ua', [0.024, -0.05, -0.018], 'fa', [0.005, 0.025, -0.02], 0.026, 0.024, [0.6, 0, -1]],
    ['x_ant', 'fa', [0.005, -0.02, 0.016], 'fa', [0, -0.23, 0.008], 0.028, 0.022, [0, 0, 1]],
    ['x_ant', 'fa', [0.012, -0.02, -0.014], 'fa', [0.004, -0.23, -0.008], 0.026, 0.02, [0.3, 0, -1]],
    ['dorsal', 'chest', [0.035, 0.07, -0.105], 'ua', [-0.01, -0.065, 0.0], 0.062, 0.024, [0.3, 0, -1]],
    ['dorsal', 'spine', [0.05, 0.03, -0.085], 'ua', [-0.01, -0.075, 0.0], 0.056, 0.022, [0.5, 0, -1]],
    ['espalda', 'chest', [0.0, 0.19, -0.115], 'chest', [0.115, 0.165, -0.095], 0.045, 0.02, [0, 0, -1]],
    ['espalda', 'chest', [0.0, 0.07, -0.11], 'chest', [0.095, 0.16, -0.095], 0.035, 0.018, [0, 0, -1]],
    ['x_trap', 'chest', [0.0, 0.31, -0.045], 'chest', [0.17, 0.225, -0.015], 0.035, 0.028, [0, 1, -0.6]],
    ['abs', 'chest', [0.04, 0.035, 0.108], 'root', [0.032, -0.015, 0.092], 0.042, 0.016, [0, 0, 1], 3],
    ['x_obl', 'root', [0.13, 0.03, 0.02], 'chest', [0.125, 0.03, 0.06], 0.045, 0.026, [1, 0, 0.4]],
    ['x_erec', 'root', [0.035, 0.02, -0.085], 'chest', [0.035, 0.13, -0.105], 0.026, 0.026, [0, 0, -1]],
    ['glut', 'root', [0.045, 0.02, -0.095], 'th', [0.045, -0.12, -0.025], 0.075, 0.045, [0.3, 0, -1]],
    ['glut', 'root', [0.125, 0.06, -0.03], 'th', [0.055, -0.02, 0.0], 0.045, 0.026, [1, 0.2, 0]],
    ['cuad', 'root', [0.065, -0.04, 0.075], 'sh', [0.0, -0.005, 0.05], 0.042, 0.036, [0, 0, 1]],
    ['cuad', 'th', [0.05, -0.05, 0.012], 'sh', [0.024, 0.02, 0.035], 0.052, 0.036, [1, 0, 0.5]],
    ['cuad', 'th', [-0.025, -0.2, 0.03], 'sh', [-0.022, 0.02, 0.04], 0.044, 0.032, [-0.6, 0, 0.6]],
    ['isq', 'root', [0.055, -0.085, -0.055], 'sh', [0.035, -0.03, -0.03], 0.034, 0.032, [0.3, 0, -1]],
    ['isq', 'root', [0.035, -0.085, -0.055], 'sh', [-0.03, -0.03, -0.03], 0.034, 0.032, [-0.3, 0, -1]],
    ['x_add', 'root', [0.02, -0.08, 0.03], 'th', [-0.025, -0.27, 0.0], 0.045, 0.03, [-1, 0, 0.2]],
    ['gem', 'th', [0.03, -0.40, -0.03], 'sh', [0.008, -0.27, -0.045], 0.03, 0.03, [0.4, 0, -1]],
    ['gem', 'th', [-0.03, -0.40, -0.03], 'sh', [-0.008, -0.27, -0.045], 0.032, 0.03, [-0.4, 0, -1]],
    ['gem', 'sh', [0, -0.12, -0.035], 'sh', [0, -0.36, -0.04], 0.036, 0.022, [0, 0, -1]],
    ['x_tib', 'sh', [0.022, -0.03, 0.035], 'sh', [0.012, -0.33, 0.04], 0.022, 0.02, [0.4, 0, 1]],
    ['_ten', 'sh', [0, -0.30, -0.045], 'ft', [0, -0.025, -0.05], 0.012, 0.01, [0, 0, -1]]
  ];
  const mats = {}, byId = {}, spans = [], picks = [];
  function matFor(id) {
    if (id === '_ten') return mTendon;
    if (!mats[id]) mats[id] = new T.MeshStandardMaterial({ color: COL.nat, roughness: 0.48, map: fib, bumpMap: fib, bumpScale: 0.006, emissive: 0x000000 });
    return mats[id];
  }
  MS.forEach(d => {
    const [id, ba, pa, bb, pb, w, th, n, segs] = d;
    const sides = (ba === 'chest' || ba === 'spine' || ba === 'root') && (bb === 'chest' || bb === 'spine' || bb === 'root') && pa[0] === 0 && pb[0] === 0 ? [1] : [1, -1];
    sides.forEach(s => {
      const k = s > 0 ? 'L' : 'R';
      const bone = n2 => (['chest', 'spine', 'root', 'neck'].includes(n2) ? B[n2] : B[n2 + k]);
      const sp = { id, A: bone(ba), B: bone(bb), pa: V(s * pa[0], pa[1], pa[2]), pb: V(s * pb[0], pb[1], pb[2]), w, th, n: V(s * n[0], n[1], n[2]), meshes: [], segs: segs || 1, L0: 0 };
      for (let i = 0; i < sp.segs; i++) {
        const m = new T.Mesh(gBelly, matFor(id));
        m.userData.m = id; body.add(m); sp.meshes.push(m); own.push(m);
        if (id !== '_ten') { picks.push(m); (byId[id] = byId[id] || []).push(m); }
      }
      spans.push(sp);
    });
  });
  const tA = V(0, 0, 0), tB = V(0, 0, 0), tN = V(0, 0, 0), tX = V(0, 0, 0), tY = V(0, 0, 0), tZ = V(0, 0, 0), tM = new T.Matrix4();
  const nq = new T.Quaternion();
  function updateSpans(init) {
    body.updateMatrixWorld(true);
    spans.forEach(sp => {
      tA.copy(sp.pa).applyMatrix4(sp.A.matrixWorld);
      tB.copy(sp.pb).applyMatrix4(sp.B.matrixWorld);
      sp.A.getWorldQuaternion(nq); tN.copy(sp.n).applyQuaternion(nq).normalize();
      const len = tA.distanceTo(tB);
      if (init) sp.L0 = len;
      const k = Math.min(1.45, Math.max(0.8, Math.sqrt(sp.L0 / Math.max(len, 1e-3))));
      tY.copy(tA).sub(tB).normalize();
      tZ.copy(tN).addScaledVector(tY, -tN.dot(tY));
      if (tZ.lengthSq() < 1e-6) tZ.set(0, 0, 1);
      tZ.normalize(); tX.crossVectors(tY, tZ).normalize();
      tM.makeBasis(tX, tY, tZ);
      sp.meshes.forEach((m, i) => {
        const a = sp.segs > 1 ? i / sp.segs + 0.04 : 0, b = sp.segs > 1 ? (i + 1) / sp.segs - 0.04 : 1;
        m.position.copy(tA).lerp(tB, a);
        m.quaternion.setFromRotationMatrix(tM);
        m.scale.set(sp.w * k, len * (b - a), sp.th * k);
        m.userData.mid = (m.userData.mid || V(0, 0, 0)).copy(tA).lerp(tB, (a + b) / 2);
      });
    });
  }

  /* ---------- Cinemática inversa ---------- */
  const qInv = new T.Quaternion(), q1 = new T.Quaternion(), qT = new T.Quaternion(), Y_DOWN = V(0, -1, 0), XAX = V(1, 0, 0), YAX = V(0, 1, 0);
  function solve(S, Tg, pole, a, b) {
    const d = Tg.clone().sub(S);
    let D = d.length();
    D = Math.min(Math.max(D, Math.abs(a - b) + 0.02), (a + b) * 0.995);
    const dn = d.normalize();
    const cosA = Math.min(1, Math.max(-1, (a * a + D * D - b * b) / (2 * a * D))), sinA = Math.sqrt(1 - cosA * cosA);
    const p = pole.clone().addScaledVector(dn, -pole.dot(dn));
    if (p.lengthSq() < 1e-6) p.set(0, 0, 1).addScaledVector(dn, -dn.z);
    p.normalize();
    const E = S.clone().addScaledVector(dn, a * cosA).addScaledVector(p, a * sinA);
    const Tn = S.clone().addScaledVector(dn, D);
    return { u: E.clone().sub(S).normalize(), f: Tn.sub(E).normalize(), p };
  }
  function setLimb(up, lo, u, f, p, sg) {
    q1.setFromUnitVectors(Y_DOWN, u);
    qInv.copy(q1).invert();
    let bv = f.clone().addScaledVector(u, -f.dot(u));
    if (bv.lengthSq() < 4e-4) bv = p.clone().negate().addScaledVector(u, p.dot(u));
    bv.applyQuaternion(qInv);
    const phi = Math.atan2(sg * bv.x, sg * bv.z);
    qT.setFromAxisAngle(YAX, phi);
    up.quaternion.copy(q1).multiply(qT);
    const fl = f.clone().applyQuaternion(qInv).applyAxisAngle(YAX, -phi);
    lo.quaternion.setFromAxisAngle(XAX, Math.atan2(-fl.z, -fl.y));
  }
  const tmpQ = new T.Quaternion();
  function frameTo(frame, parent, p, isDir) {
    const v = va(p);
    if (frame === 'w') { if (isDir) { parent.getWorldQuaternion(tmpQ); return v.applyQuaternion(tmpQ.invert()); } return parent.worldToLocal(v); }
    if (frame === 'r' && parent !== root) {
      if (isDir) { root.getWorldQuaternion(tmpQ); v.applyQuaternion(tmpQ); parent.getWorldQuaternion(tmpQ); return v.applyQuaternion(tmpQ.invert()); }
      return parent.worldToLocal(root.localToWorld(v));
    }
    if (frame === 'c' && parent !== chest) {
      if (isDir) { chest.getWorldQuaternion(tmpQ); v.applyQuaternion(tmpQ); parent.getWorldQuaternion(tmpQ); return v.applyQuaternion(tmpQ.invert()); }
      return parent.worldToLocal(chest.localToWorld(v));
    }
    return v;
  }
  const mir = a => [-a[0], a[1], a[2]];
  function limbs(spec, kind) {
    if (!spec) return;
    [1, -1].forEach(s => {
      const k = s > 0 ? 'L' : 'R';
      const tg = s > 0 ? spec.L : (spec.R || mir(spec.L));
      const pl = s > 0 ? spec.pole : (spec.poleR || mir(spec.pole));
      const up = kind === 'a' ? B['ua' + k] : B['th' + k], lo = kind === 'a' ? B['fa' + k] : B['sh' + k];
      const par = up.parent;
      const S = up.position.clone();
      const r = solve(S, frameTo(spec.f, par, tg, false), frameTo(spec.f, par, pl, true).normalize(),
        kind === 'a' ? L1 : T1, kind === 'a' ? L2 : T2);
      setLimb(up, lo, r.u, r.f, r.p, kind === 'a' ? 1 : -1);
    });
  }
  const wq = new T.Quaternion(), dq = new T.Quaternion();
  function feet(ft) {
    body.updateMatrixWorld(true);
    ['L', 'R'].forEach(k => {
      const f = (ft && (ft[k] || (ft.w !== undefined || ft.r !== undefined ? ft : null))) || { r: 0 };
      const a = B['ft' + k];
      if (f.w !== undefined) {
        a.parent.getWorldQuaternion(wq);
        root.getWorldQuaternion(dq);
        const yaw = new T.Euler(0, 0, 0).setFromQuaternion(dq, 'YXZ').y;
        dq.setFromEuler(new T.Euler(-f.w * R, yaw, 0, 'YXZ'));
        a.quaternion.copy(wq.invert().multiply(dq));
      } else a.quaternion.setFromAxisAngle(XAX, -f.r * R);
    });
  }
  function applyPose(P) {
    root.position.set(P.p[0], P.p[1], P.p[2]);
    root.rotation.set(P.r[0] * R, P.r[1] * R, P.r[2] * R);
    spine.rotation.set((P.sp || 0) * R, 0, 0);
    chest.rotation.set((P.ch || 0) * R, 0, 0);
    neck.rotation.set((P.nk || 0) * R, 0, 0);
    body.updateMatrixWorld(true);
    limbs(P.arm, 'a');
    limbs(P.leg, 'l');
    feet(P.ft);
    updateSpans(false);
    syncSkin();
  }
  /* Interpolación entre posturas */
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpA = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
  function limbMix(a, b, t) {
    if (!a || !b) return a || b;
    if (a.f !== b.f) return t < 0.5 ? a : b;
    const o2 = { f: a.f, L: lerpA(a.L, b.L, t), pole: lerpA(a.pole, b.pole, t) };
    if (a.R || b.R) o2.R = lerpA(a.R || mir(a.L), b.R || mir(b.L), t);
    if (a.poleR || b.poleR) o2.poleR = lerpA(a.poleR || mir(a.pole), b.poleR || mir(b.pole), t);
    return o2;
  }
  function ftMix(a, b, t) {
    const one = (x, y) => {
      x = x || { r: 0 }; y = y || { r: 0 };
      if (x.w !== undefined && y.w !== undefined) return { w: lerp(x.w, y.w, t) };
      if (x.r !== undefined && y.r !== undefined) return { r: lerp(x.r, y.r, t) };
      return t < 0.5 ? x : y;
    };
    const side = (f, k) => (f && (f[k] || (f.w !== undefined || f.r !== undefined ? f : null))) || null;
    return { L: one(side(a, 'L'), side(b, 'L')), R: one(side(a, 'R'), side(b, 'R')) };
  }
  function mix(A, Bp, t) {
    return { p: lerpA(A.p, Bp.p, t), r: lerpA(A.r, Bp.r, t), sp: lerp(A.sp || 0, Bp.sp || 0, t), ch: lerp(A.ch || 0, Bp.ch || 0, t), nk: lerp(A.nk || 0, Bp.nk || 0, t),
      arm: limbMix(A.arm, Bp.arm, t), leg: limbMix(A.leg, Bp.leg, t), ft: ftMix(A.ft, Bp.ft, t) };
  }

  /* ---------- Postura de reposo ---------- */
  const IDLE = { p: [0, 0.975, 0], r: [0, 0, 0], arm: { f: 'c', L: [0.30, -0.36, 0.05], pole: [0.25, 0, -1] }, leg: { f: 'w', L: [0.13, 0.075, 0.0], pole: [0.1, 0, 1] }, ft: { w: 0 } };
  applyPose({ p: [0, 0.98, 0], r: [0, 0, 0], arm: { f: 'c', L: [0.205, -0.385, 0.02], pole: [0, 0, -1] }, leg: { f: 'w', L: [0.096, 0.07, 0.0], pole: [0, 0, 1] }, ft: { w: 0 } });
  updateSpans(true);

  /* Sombra en el suelo */
  const shadow = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; shadow.scale.set(0.42, 0.42, 1); scene.add(shadow);

  /* ---------- Equipamiento ---------- */
  const props = new T.Group(); scene.add(props);
  let dyn = [];
  const handW = k => B['fa' + k].localToWorld(GRIP.clone());
  const forearmDir = k => { const a = B['fa' + k].localToWorld(V(0, 0, 0)); return handW(k).sub(a).normalize(); };
  function cyl(r, mat) { const m = new T.Mesh(gCylC, mat); m.scale.set(r, 1, r); return m; }
  function orient(m, a, b) {
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(YAX, b.clone().sub(a).normalize());
    m.scale.y = Math.max(a.distanceTo(b), 1e-3);
  }
  function barMesh(len, plates) {
    const g = new T.Group();
    const bar = cyl(0.013, mMetal); bar.scale.y = len; g.add(bar);
    if (plates) [1, -1].forEach(s => {
      const pl = cyl(0.2, mDark); pl.scale.y = 0.05; pl.position.y = s * (len / 2 - 0.2); g.add(pl);
      const pl2 = cyl(0.16, mDark); pl2.scale.y = 0.04; pl2.position.y = s * (len / 2 - 0.25); g.add(pl2);
    });
    return g;
  }
  function dbMesh(heads) {
    const g = new T.Group();
    const h = cyl(0.016, mMetal); h.scale.y = 0.15; g.add(h);
    if (heads) [1, -1].forEach(s => { const p = cyl(0.055, mDark); p.scale.y = 0.06; p.position.y = s * 0.1; g.add(p); });
    return g;
  }
  function buildProps(list) {
    while (props.children.length) props.remove(props.children[0]);
    [root, chest].forEach(b => b.children.filter(c => c.userData.prop).forEach(c => b.remove(c)));
    dyn = [];
    (list || []).forEach(pr => {
      const reps = pr.mir ? [1, -1] : [1];
      reps.forEach(s => {
        if (pr.t === 'box') {
          const m = new T.Mesh(gBox, pr.m === 'metal' ? mMetal : pr.m === 'dark' ? mDark : mPad);
          m.position.set(s * pr.c[0], pr.c[1], pr.c[2]); m.scale.set(pr.s[0], pr.s[1], pr.s[2]);
          m.rotation.set((pr.rx || 0) * R, 0, 0);
          if (pr.at === 'r' || pr.at === 'c') { m.userData.prop = 1; (pr.at === 'r' ? root : chest).add(m); } else props.add(m);
        }
      });
      if (pr.t === 'bar') {
        const g = barMesh(pr.len, pr.pl);
        if (pr.at === 'r') {
          g.userData.prop = 1; g.position.set(pr.p[0], pr.p[1], pr.p[2]); g.rotation.z = Math.PI / 2; root.add(g);
        } else {
          props.add(g);
          dyn.push(() => { const a = handW('L'), b = handW('R'); g.position.copy(a).add(b).multiplyScalar(0.5); g.quaternion.setFromUnitVectors(YAX, a.sub(b).normalize()); });
        }
      }
      if (pr.t === 'db' || pr.t === 'grip') {
        (pr.side ? [pr.side] : ['L', 'R']).forEach(k => {
          const g = dbMesh(pr.t === 'db'); props.add(g);
          const ax = va(pr.ax);
          dyn.push(() => {
            const f = forearmDir(k), a = ax.clone().addScaledVector(f, -ax.dot(f));
            if (a.lengthSq() < 1e-4) a.set(1, 0, 0);
            g.position.copy(handW(k)); g.quaternion.setFromUnitVectors(YAX, a.normalize());
          });
        });
      }
      if (pr.t === 'cable') {
        const anc = va(pr.a);
        const line = new T.Mesh(gCyl, mCable); line.scale.set(0.005, 1, 0.005); props.add(line);
        const pul = new T.Mesh(gSph, mDark); pul.scale.setScalar(0.035); pul.position.copy(anc); props.add(pul);
        if (pr.col !== 0) {
          const col = new T.Mesh(gBox, mDark); const h = Math.max(anc.y, 0.6) + 0.15;
          const off = V(anc.x, 0, anc.z); if (off.lengthSq() > 1e-4) off.normalize().multiplyScalar(0.08);
          col.position.set(anc.x + off.x, h / 2, anc.z + off.z); col.scale.set(0.09, h, 0.09); props.add(col);
        }
        dyn.push(() => {
          const tg = pr.to === 'mid' ? handW('L').add(handW('R')).multiplyScalar(0.5) : handW(pr.to);
          line.position.copy(anc);
          const d = tg.sub(anc); line.scale.y = Math.max(d.length(), 1e-3);
          line.quaternion.setFromUnitVectors(YAX, d.normalize());
        });
      }
      if (pr.t === 'roll') {
        const m = cyl(0.045, mPad); props.add(m);
        dyn.push(() => {
          const a = B.shL.localToWorld(va(pr.p)), b = B.shR.localToWorld(V(-pr.p[0], pr.p[1], pr.p[2]));
          const mid = a.clone().add(b).multiplyScalar(0.5), d = a.sub(b).normalize();
          m.position.copy(mid); m.quaternion.setFromUnitVectors(YAX, d); m.scale.y = 0.5;
        });
      }
      if (pr.t === 'plat') {
        const m = new T.Mesh(gBox, mDark); m.scale.set(pr.s[0], pr.s[1], pr.s[2]); m.rotation.x = (pr.rx || 0) * R; props.add(m);
        dyn.push(() => {
          const a = B.ftL.localToWorld(V(0, -0.075, 0.06)), b = B.ftR.localToWorld(V(0, -0.075, 0.06));
          m.position.copy(a).add(b).multiplyScalar(0.5);
        });
      }
    });
  }
  function updateProps() { dyn.forEach(f => f()); }

  /* ---------- Modelo anatómico human-muscle-rig ---------- */
  const HM = o.hmr || null;
  var skin = null; // var: syncSkin se llama antes de esta línea durante el armado inicial
  const SK = 1.04, SKOFF = V(0, 0.0737 * 1.04, -0.037 * 1.04);
  const palData = HM ? new Uint8Array(HM.palette.width * HM.palette.height * 4) : null;
  const palTex = HM ? new T.DataTexture(palData, HM.palette.width, HM.palette.height, T.RGBAFormat) : null;
  if (palTex) { palTex.flipY = false; palTex.minFilter = palTex.magFilter = T.LinearFilter; palTex.generateMipmaps = false; }
  function paintCell(cell, rgb, lift) {
    const P2 = HM.palette, sm = lift ? (P2.isolateShadeMin || 0.72) : P2.shadeMin;
    for (let row = 0; row < P2.rows; row++) {
      const f = sm + (1 - sm) * (row / (P2.rows - 1));
      for (let px = 0; px < P2.cellPixels; px++) {
        const i = (row * P2.width + cell * P2.cellPixels + px) * 4;
        palData[i] = Math.round(rgb[0] * f); palData[i + 1] = Math.round(rgb[1] * f); palData[i + 2] = Math.round(rgb[2] * f); palData[i + 3] = 255;
      }
    }
  }
  function paintRange(r, rgb) { for (let c = r[0]; c <= r[1]; c++) paintCell(c, rgb); }
  const hex3 = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  function paintSkin() {
    if (!skin) return;
    const Lr = HM.layers;
    paintRange([0, HM.palette.cells - 1], [150, 150, 150]);
    paintRange(Lr.bones, [226, 218, 198]);
    paintRange(Lr.connective, [222, 216, 206]);
    paintRange(Lr.shell, mode === 'muscle' ? [170, 120, 110] : [120, 108, 104]);
    paintRange(Lr.muscles, mode === 'muscle' ? [112, 66, 61] : [122, 104, 100]);
    const cellsOf = id => HM.cells[id] || [];
    if (mode === 'muscle' && sel) cellsOf(sel).forEach(c => paintCell(c, [255, 96, 60], true));
    if (mode === 'ex') ['an', 'es', 'sy', 'ag'].forEach(r => (roles[r] || []).forEach(id => cellsOf(id).forEach(c => paintCell(c, hex3(COL[r]), true))));
    palTex.needsUpdate = true;
  }
  const sb = {}, corr = {};
  function restCorr(from, to) { return new T.Quaternion().setFromUnitVectors(Y_DOWN, va(to).normalize()); }
  function syncSkin() {
    if (!skin) return;
    root.updateMatrixWorld(true);
    const rp = root.getWorldPosition(V(0, 0, 0)).sub(SKOFF).multiplyScalar(1 / SK);
    sb.pelvis.position.copy(rp).sub(sb.root.position);
    sb.pelvis.quaternion.copy(root.quaternion);
    const a1 = spine.rotation.x / 3, a2 = chest.rotation.x / 2;
    ['spine_01', 'spine_02', 'spine_03'].forEach(n => sb[n].quaternion.setFromAxisAngle(XAX, a1));
    ['spine_04', 'spine_05'].forEach(n => sb[n].quaternion.setFromAxisAngle(XAX, a2));
    sb.neck_01.quaternion.copy(neck.quaternion);
    ['L', 'R'].forEach(k => {
      const sx = k === 'L' ? '_l' : '_r', c = corr[k];
      sb['upper_arm' + sx].quaternion.copy(B['ua' + k].quaternion).multiply(c.uaI);
      sb['forearm' + sx].quaternion.copy(c.ua).multiply(B['fa' + k].quaternion).multiply(c.faI);
      sb['thigh' + sx].quaternion.copy(B['th' + k].quaternion).multiply(c.thI);
      sb['shin' + sx].quaternion.copy(c.th).multiply(B['sh' + k].quaternion).multiply(c.shI);
      sb['foot' + sx].quaternion.copy(c.sh).multiply(B['ft' + k].quaternion);
    });
  }
  function loadSkin(url) {
    if (!HM || !T.GLTFLoader) return;
    new T.GLTFLoader().load(url, g => {
      const grp2 = new T.Group(); grp2.scale.setScalar(SK); grp2.position.copy(SKOFF); grp2.add(g.scene); scene.add(grp2);
      let mesh = null;
      g.scene.traverse(x => { if (x.isBone) sb[x.name] = x; if (x.isSkinnedMesh) mesh = x; });
      const need2 = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01', 'upper_arm_l', 'upper_arm_r', 'forearm_l', 'forearm_r', 'thigh_l', 'thigh_r', 'shin_l', 'shin_r', 'foot_l', 'foot_r'];
      if (!mesh || need2.some(n2 => !sb[n2])) { scene.remove(grp2); if (o.onSkin) o.onSkin(false); return; }
      const wp = n2 => sb[n2].getWorldPosition(V(0, 0, 0));
      g.scene.updateMatrixWorld(true);
      ['L', 'R'].forEach(k => {
        const sx = k === 'L' ? '_l' : '_r';
        const q = (a, b) => restCorr(null, wp(b).sub(wp(a)).toArray());
        const c = { ua: q('upper_arm' + sx, 'forearm' + sx), fa: q('forearm' + sx, 'hand' + sx), th: q('thigh' + sx, 'shin' + sx), sh: q('shin' + sx, 'foot' + sx) };
        c.uaI = c.ua.clone().invert(); c.faI = c.fa.clone().invert(); c.thI = c.th.clone().invert(); c.shI = c.sh.clone().invert();
        corr[k] = c;
      });
      mesh.frustumCulled = false;
      mesh.material = new T.MeshStandardMaterial({ map: palTex, roughness: 0.55, metalness: 0, side: T.DoubleSide, skinning: true });
      skin = mesh;
      own.forEach(m2 => { m2.visible = false; });
      paintSkin(); syncSkin(); need = true;
      if (o.onSkin) o.onSkin(true);
    }, undefined, () => { if (o.onSkin) o.onSkin(false); });
  }

  /* ---------- Colores ---------- */
  const NAMES = o.names || {};
  let mode = 'muscle', sel = null, roles = null;
  function paint() {
    Object.keys(mats).forEach(id => {
      const m = mats[id];
      let c = COL.nat, e = 0x000000;
      if (mode === 'muscle') { if (id === sel) { c = COL.sel; e = 0x3d0805; } }
      else {
        c = COL.clay;
        ['an', 'es', 'sy', 'ag'].forEach(r => { if (roles[r] && roles[r].includes(id)) { c = COL[r]; e = r === 'ag' ? 0x3a0a05 : 0x000000; } });
      }
      m.color.setHex(c); m.emissive.setHex(e);
    });
    mDeep.color.setHex(mode === 'muscle' ? COL.deep : 0x3e3331);
    paintSkin();
    need = true;
  }

  /* ---------- Cámara ---------- */
  let az = 0, el = 8, dist = 4.2, tgt = V(0, 0.92, 0), azT = 0, elT = 8, autoRot = !o.reduced;
  const box = new T.Box3(), tmpBox = new T.Box3();
  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    const size = box.getSize(V(0, 0, 0)), c = box.getCenter(V(0, 0, 0));
    tgt.copy(c);
    const vh = Math.tan(cam.fov * R / 2), horiz = Math.max(size.x, size.z) * 0.9, vert = size.y;
    dist = Math.max(vert / 2 / vh, horiz / 2 / (vh * cam.aspect)) * 1.12 + Math.max(size.x, size.z) * 0.18;
    dist = Math.max(dist, 1.6);
  }
  function placeCam() {
    const a = az * R, e = el * R;
    cam.position.set(tgt.x + dist * Math.sin(a) * Math.cos(e), tgt.y + dist * Math.sin(e), tgt.z + dist * Math.cos(a) * Math.cos(e));
    cam.lookAt(tgt);
  }
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fit(); need = true;
  }
  const ro = new ResizeObserver(size); ro.observe(stage);

  /* ---------- Ejercicios ---------- */
  let cur = null, clock = 0, playing = !o.reduced, need = true, last = performance.now(), scrubT = null;
  const PH = [1.2, 0.5, 2.2, 0.5], CYC = PH.reduce((a, b) => a + b, 0);
  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function phaseAt(c) {
    let x = c % CYC;
    if (x < PH[0]) return { t: ease(x / PH[0]), ph: 'con', p: x / PH[0] };
    x -= PH[0]; if (x < PH[1]) return { t: 1, ph: 'top', p: x / PH[1] };
    x -= PH[1]; if (x < PH[2]) return { t: 1 - ease(x / PH[2]), ph: 'ecc', p: x / PH[2] };
    x -= PH[2]; return { t: 0, ph: 'bot', p: x / PH[3] };
  }
  function boundsFor(P) { applyPose(P); updateProps(); body.updateMatrixWorld(true); tmpBox.setFromObject(body); tmpBox.expandByObject(props); return tmpBox.clone(); }
  function showExercise(k) {
    const a = o.anim[k]; if (!a) return false;
    mode = 'ex'; roles = o.roles(k); cur = { k, A: a.A, B: Object.assign({}, a.A, a.B) };
    buildProps(a.props);
    box.copy(boundsFor(cur.A)).union(boundsFor(cur.B));
    box.min.y = Math.min(box.min.y, 0);
    az = azT = (a.cam || [60, 12])[0]; el = elT = (a.cam || [60, 12])[1];
    autoRot = false; clock = 0; scrubT = null;
    shadow.visible = false;
    fit(); paint(); need = true; return true;
  }
  function showMuscle(id, face) {
    mode = 'muscle'; sel = id; roles = null;
    if (cur) { cur = null; buildProps([]); }
    applyPose(IDLE);
    box.setFromObject(body); box.min.y = 0;
    shadow.visible = true;
    if (face) { azT = o.back.has(id) ? 180 : 0; autoRot = false; }
    fit(); paint(); need = true;
  }

  /* ---------- Etiquetas ---------- */
  const labs = o.labels;
  const pv = V(0, 0, 0);
  function labelAt(el2, id) {
    const ms = byId[id]; if (!ms) { el2.hidden = true; return; }
    let best = null, bd = Infinity;
    ms.forEach(m => { const d = m.userData.mid.distanceTo(cam.position); if (d < bd) { bd = d; best = m; } });
    pv.copy(best.userData.mid).project(cam);
    const w = stage.clientWidth, h = stage.clientHeight;
    const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h;
    el2.hidden = pv.z > 1;
    const lw = el2.offsetWidth || 120;
    el2._x = Math.round(Math.min(Math.max(x, 10), w - lw - 4)); el2._y = Math.round(Math.min(Math.max(y, 40), h - 90));
    el2.style.transform = `translate(${el2._x}px,${el2._y}px)`;
  }
  function updateLabels() {
    const list = [];
    if (mode === 'muscle' && sel) list.push([sel, 'sel']);
    if (mode === 'ex') ['ag', 'sy', 'an'].forEach(r => { if (roles[r] && roles[r][0]) list.push([roles[r][0], r]); });
    const shown = [];
    [...labs.children].forEach((el2, i) => {
      const it = list[i];
      if (!it) { el2.hidden = true; return; }
      if (el2.dataset.k !== it.join()) {
        el2.dataset.k = it.join(); el2.dataset.r = it[1];
        el2.querySelector('span').textContent = NAMES[it[0]] || it[0];
      }
      labelAt(el2, it[0]);
      if (!el2.hidden) shown.push(el2);
    });
    /* Separar etiquetas que se tocan */
    shown.sort((a2, b2) => a2._y - b2._y);
    for (let i = 1; i < shown.length; i++) {
      const pa2 = shown[i - 1], pb2 = shown[i];
      if (Math.abs(pb2._x - pa2._x) < 150 && pb2._y - pa2._y < 26) { pb2._y = pa2._y + 26; pb2.style.transform = `translate(${pb2._x}px,${pb2._y}px)`; }
    }
  }

  /* ---------- Interacción ---------- */
  const ray = new T.Raycaster(), ptr = new T.Vector2();
  let down = null, moved = 0;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, az: azT, el: elT }; moved = 0; autoRot = false; try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* sin captura */ } });
  canvas.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
    azT = down.az - dx * 0.45; elT = Math.min(60, Math.max(-10, down.el + dy * 0.3)); az = azT; el = elT; need = true;
  });
  canvas.addEventListener('pointerup', e => {
    if (down && moved < 6) {
      const rc = canvas.getBoundingClientRect();
      ptr.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
      ray.setFromCamera(ptr, cam);
      const hit = ray.intersectObjects(picks, false)[0];
      if (hit && o.onPick) o.onPick(hit.object.userData.m, mode);
    }
    down = null;
  });
  canvas.addEventListener('pointercancel', () => { down = null; });

  /* ---------- Bucle ---------- */
  let vis = true;
  const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; }); io.observe(stage);
  let lastPh = '';
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!vis || document.hidden) return;
    if (mode === 'muscle' && autoRot) { azT += dt * 14; need = true; }
    const da = azT - az, de = elT - el;
    if (Math.abs(da) > 0.05 || Math.abs(de) > 0.05) { az += da * 0.12; el += de * 0.12; need = true; }
    if (cur) {
      if (playing && scrubT === null) clock += dt;
      const ph = scrubT !== null ? { t: scrubT, ph: 'scrub', p: 0 } : phaseAt(clock);
      applyPose(mix(cur.A, cur.B, ph.t)); updateProps();
      if (o.onPhase && (ph.ph !== lastPh || ph.ph !== 'scrub')) { o.onPhase(ph, (clock % CYC) / CYC); lastPh = ph.ph; }
      need = true;
    }
    if (!need) return;
    placeCam();
    renderer.render(scene, cam);
    updateLabels();
    need = false;
  }
  size();
  showMuscle(o.start || 'pecho', false);
  requestAnimationFrame(loop);
  if (o.skinUrl) loadSkin(o.skinUrl);

  return {
    showMuscle, showExercise,
    play(v) { playing = v; scrubT = null; need = true; },
    scrub(t) { scrubT = t; need = true; },
    isPlaying: () => playing,
    view(back) { azT = back ? 180 : 0; autoRot = false; need = true; },
    mode: () => mode
  };
};
