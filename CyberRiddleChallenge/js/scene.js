// 3D scene: keyboard, monsters, fracture, particles. Exposes window.Scene for game.js.
window.Scene = (() => {
  // without WebGL there is no scene, and game.js shows a message instead
  try {
    if (!document.createElement('canvas').getContext('webgl2') && !document.createElement('canvas').getContext('webgl'))
      return null;
  } catch {
    return null;
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    R = Math.random,
    V = (x, y, z) => new THREE.Vector3(x, y, z),
    rnd = (a, b) => a + R() * (b - a);
  const cv = document.getElementById('stage'),
    gl = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 0.92;
  const sc = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(30, 1, 1, 120),
    T = V(0, 1.7, -1.5);
  {
    const e = new THREE.Scene();
    e.background = new THREE.Color(0.3, 0.31, 0.34);
    const p = (x, y, z, w, h, i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: 2 }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      e.add(m);
    };
    p(-5, 7, 4, 5, 5, 6);
    p(7, 3, -2, 3, 7, 3);
    p(0, -6, 0, 14, 14, 0.25);
    sc.environment = new THREE.PMREMGenerator(gl).fromScene(e, 0.03).texture;
  }
  const sun = new THREE.DirectionalLight(0xfff1de, 2.1);
  sun.position.set(-6, 12, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, far: 40 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  sc.add(sun);
  const boom = new THREE.PointLight(0xff8a30, 0, 16, 1.6);
  sc.add(boom);
  const FLOOR = -2.1,
    floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShadowMaterial({ opacity: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  floor.receiveShadow = true;
  sc.add(floor);

  // ---------- scheduling in scene time, so slow motion and hit-stop affect everything
  let emit = () => {};
  let now = 0,
    slow = 1,
    slowT = 0,
    shake = 0;
  const jobs = [],
    tw = [];
  const after = (s, f) => jobs.push({ t: now + s, f });
  const tween = (d, f, done) => {
    const o = { t: 0, d, f, done };
    tw.push(o);
    return o;
  };
  const ease = (t) => 1 - (1 - t) ** 3,
    inq = (t) => t * t * t;

  // ---------- geometry
  const KH = 0.62,
    KT = 0.17,
    KR = 0.12;
  const capGeo = (w, d = 0.9) => {
    const s = 4,
      g = new THREE.BoxGeometry(1, 1, 1, s * 2 + 1, s * 2 + 1, s * 2 + 1).toNonIndexed(),
      p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv,
      b = V(w / 2 - KR, KH / 2 - KR, d / 2 - KR),
      q = V(),
      h = 0.5 / (s * 2 + 1);
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i);
      const sg = V(Math.sign(q.x), Math.sign(q.y), Math.sign(q.z));
      q.set(
        sg.x * Math.max(Math.abs(q.x) - h, 0),
        sg.y * Math.max(Math.abs(q.y) - h, 0),
        sg.z * Math.max(Math.abs(q.z) - h, 0),
      ).normalize();
      let x = sg.x * b.x + q.x * KR,
        y = sg.y * b.y + q.y * KR,
        z = sg.z * b.z + q.z * KR;
      const k = 1 - KT * (y / KH + 0.5);
      x = x - (1 - k) * 0.55 * Math.sign(x) * Math.min(1, Math.abs(x) * 2.4);
      z *= k;
      n.setXYZ(i, q.x, q.y + 0.1, q.z);
      p.setXYZ(i, x, y, z);
      u.setXY(i, x / w + 0.5, 0.5 - z / d);
    }
    return g;
  };
  // Voronoi fracture of a convex tapered block by clipping with bisector planes
  const clip = (faces, n, c) => {
    const out = [],
      cut = [];
    for (const f of faces) {
      const r = [];
      for (let i = 0; i < f.v.length; i++) {
        const a = f.v[i],
          b = f.v[(i + 1) % f.v.length],
          da = a.dot(n) - c,
          db = b.dot(n) - c;
        if (da <= 0) r.push(a);
        if (da * db < 0) {
          const m = a.clone().lerp(b, da / (da - db));
          r.push(m);
          cut.push(m);
        }
      }
      if (r.length > 2) out.push({ v: r, in: f.in });
    }
    if (cut.length > 2) {
      const m = cut.reduce((s, p) => s.add(p), V()).divideScalar(cut.length),
        x = cut[0].clone().sub(m).normalize(),
        y = n.clone().cross(x);
      cut.sort((a, b) => {
        const A = a.clone().sub(m),
          B = b.clone().sub(m);
        return Math.atan2(A.dot(y), A.dot(x)) - Math.atan2(B.dot(y), B.dot(x));
      });
      out.push({ v: cut, in: 1 });
    }
    return out;
  };
  const fracture = (w, d, n, h = KH, taper = KT) => {
    const a = w / 2,
      b = d / 2,
      t = 1 - taper,
      H = h / 2,
      c = [
        V(-a, -H, -b),
        V(a, -H, -b),
        V(a, -H, b),
        V(-a, -H, b),
        V(-a * t, H, -b * t),
        V(a * t, H, -b * t),
        V(a * t, H, b * t),
        V(-a * t, H, b * t),
      ],
      box = [
        [0, 1, 2, 3],
        [7, 6, 5, 4],
        [3, 2, 6, 7],
        [1, 0, 4, 5],
        [0, 3, 7, 4],
        [2, 1, 5, 6],
      ].map((f) => ({ v: f.map((i) => c[i]), in: 0 })),
      seeds = Array.from({ length: n }, () => V(rnd(-a, a), rnd(-H, H), rnd(-b, b)));
    return seeds
      .map((s, i) => {
        let f = box;
        seeds.forEach((o, j) => {
          if (i != j && f.length) {
            const nn = o.clone().sub(s),
              L = nn.length();
            nn.divideScalar(L);
            f = clip(f, nn, s.clone().add(o).multiplyScalar(0.5).dot(nn));
          }
        });
        if (f.length < 4) return null;
        const mid = V();
        let k = 0;
        f.forEach((q) =>
          q.v.forEach((p) => {
            mid.add(p);
            k++;
          }),
        );
        mid.divideScalar(k);
        const P = [],
          U = [],
          g = new THREE.BufferGeometry();
        for (const inn of [0, 1]) {
          const st = P.length / 3;
          f.filter((q) => q.in == inn).forEach((q) => {
            for (let i = 1; i < q.v.length - 1; i++)
              for (const p of [q.v[0], q.v[i], q.v[i + 1]]) {
                P.push(p.x - mid.x, p.y - mid.y, p.z - mid.z);
                U.push(p.x / w + 0.5, 0.5 - p.z / d);
              }
          });
          g.addGroup(st, P.length / 3 - st, inn);
        }
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        g.computeVertexNormals();
        return { g, mid };
      })
      .filter(Boolean);
  };
  const FR = [0, 1, 2].map(() => fracture(0.9, 0.9, 11)),
    FW = fracture(2.9, 0.9, 20),
    ROCK = fracture(1, 1, 14, 1, 0);
  const SHELL = { fr: fracture(0.9, 0.9, 7) };

  // ---------- keyboard
  const kb = new THREE.Group();
  kb.rotation.x = 0.36;
  kb.position.set(0, -0.55, 1.1);
  sc.add(kb);
  const caseM = new THREE.MeshPhysicalMaterial({
      color: 0x3a1838,
      roughness: 0.38,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
    }),
    dark = new THREE.MeshStandardMaterial({ color: 0x150912, roughness: 0.8 }),
    wellM = new THREE.MeshStandardMaterial({ color: 0x554a48, roughness: 0.9 }),
    inner = new THREE.MeshStandardMaterial({ color: 0xb98750, roughness: 0.95, flatShading: true }),
    stemM = new THREE.MeshStandardMaterial({ color: 0x8a2f4a, roughness: 0.5 });
  const rbox = (w, h, d, r, m) => {
    const s = 4,
      g = new THREE.BoxGeometry(1, 1, 1, 9, 9, 9).toNonIndexed(),
      p = g.attributes.position,
      n = g.attributes.normal,
      q = V(),
      e = 0.5 / 9;
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i);
      const g3 = [Math.sign(q.x), Math.sign(q.y), Math.sign(q.z)];
      q.set(
        g3[0] * Math.max(Math.abs(q.x) - e, 0),
        g3[1] * Math.max(Math.abs(q.y) - e, 0),
        g3[2] * Math.max(Math.abs(q.z) - e, 0),
      ).normalize();
      p.setXYZ(i, g3[0] * (w / 2 - r) + q.x * r, g3[1] * (h / 2 - r) + q.y * r, g3[2] * (d / 2 - r) + q.z * r);
      n.setXYZ(i, q.x, q.y, q.z);
    }
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i += 3) {
      const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)),
        ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)),
        nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
      for (let j = i; j < i + 3; j++) {
        const x = p.getX(j),
          y = p.getY(j),
          z = p.getZ(j);
        if (nx > ny && nx > nz) uv.setXY(j, (x - Math.sign(x) * y) / 5, -z / 5);
        else uv.setXY(j, x / 5, (-z + Math.sign(z) * y) / 5);
      }
    }
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    return o;
  };
  const W = 11.5,
    D = 5.9,
    base = rbox(W, 1, D, 0.3, caseM);
  base.position.set(0, -0.62, -0.1);
  kb.add(base);
  const well = rbox(W - 0.7, 0.3, 4.3, 0.12, wellM);
  well.position.set(0, -0.2, 0.5);
  kb.add(well);
  const lip = rbox(W, 0.62, 1.35, 0.26, caseM);
  lip.position.set(0, 0.1, -2.45);
  kb.add(lip);
  const texs = {};
  let world = 0;
  const INK = ['#33241c', '#3a1408', '#2b1c6b'];
  const capMat = (t, w = 1) => {
    const k = world + t + w;
    if (texs[k]) return texs[k];
    const c = document.createElement('canvas'),
      H = 192;
    c.width = H * w;
    c.height = H;
    const x = c.getContext('2d'),
      im = TX[DEF[world].k + '-k'].image,
      ox = R() * (512 - 170 * w),
      oy = R() * 340;
    x.drawImage(im, ox, oy, 170 * w, 170, 0, 0, c.width, H);
    for (const [x0, y0, x1, y1] of [
      [0, 0, 40, 0],
      [c.width, 0, c.width - 40, 0],
      [0, 0, 0, 40],
      [0, H, 0, H - 40],
    ]) {
      const g = x.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, ['#5b301899', '#4a1f0d99', '#4b55c477'][world]);
      g.addColorStop(1, '#0000');
      x.fillStyle = g;
      x.fillRect(0, 0, c.width, H);
    }
    {
      const g = x.createRadialGradient(c.width / 2, H * 0.53, 10, c.width / 2, H * 0.53, H * 0.62);
      g.addColorStop(0, ['#ded2b8ee', '#c9ae90dd', '#c6dbf7bb'][world]);
      g.addColorStop(0.6, ['#ded2b8aa', '#c9ae9099', '#c6dbf766'][world]);
      g.addColorStop(1, '#ded2b800');
      x.setTransform(w > 1 ? 2.4 : 1, 0, 0, 1, w > 1 ? -c.width * 0.7 : 0, 0);
      x.fillStyle = g;
      x.fillRect(0, 0, c.width, H);
      x.setTransform(1, 0, 0, 1, 0, 0);
    }
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = w > 1 ? '700 84px Rubik,sans-serif' : '800 92px Unbounded,Rubik,sans-serif';
    x.fillStyle = '#ffffff66';
    x.fillText(t, c.width / 2 + 2, H * 0.53 + 3, c.width * 0.84);
    x.fillStyle = INK[world];
    x.fillText(t, c.width / 2, H * 0.53, c.width * 0.84);
    const m = new THREE.CanvasTexture(c);
    m.colorSpace = THREE.SRGBColorSpace;
    m.anisotropy = 8;
    return (texs[k] = new THREE.MeshPhysicalMaterial({
      map: m,
      bumpMap: m,
      bumpScale: world == 2 ? 1.2 : 2.2,
      roughness: [0.5, 0.72, 0.16][world],
      metalness: [0.18, 0, 0][world],
      clearcoat: [0.15, 0, 0.9][world],
      clearcoatRoughness: 0.25,
      emissive: world == 2 ? 0x24305e : 0,
      emissiveIntensity: 0.5,
    }));
  };
  const G1 = capGeo(0.9),
    GW = capGeo(2.9),
    stemG = new THREE.BoxGeometry(0.26, 0.34, 0.26),
    holeG = new THREE.PlaneGeometry(0.8, 0.8);
  let keys = [],
    keyGroup = new THREE.Group();
  kb.add(keyGroup);
  const mesh = (g, m) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    return o;
  };
  const setKeys = (rows, labels) => {
    keyGroup.clear();
    keys = [];
    const cols = Math.max(...rows.map((r) => r.length)),
      s = Math.min(1, 10.35 / cols);
    keyGroup.scale.set(s, 1, 1);
    const add = (c, x, z, w) => {
      const g = w > 1 ? GW : G1,
        m = capMat(c.label || c.c, w),
        o = mesh(g, m),
        st = mesh(stemG, stemM);
      o.position.set(x, 0.3, z);
      o.material = m;
      st.position.set(x, 0.02, z);
      keyGroup.add(o, st);
      o.userData.key = keys.length;
      keys.push({ c: c.c, act: c.act, o, m, w, x, z, y: 0.3, v: 0, down: 0, state: 0, frag: null });
    };
    rows.forEach((r, i) => [...r].forEach((c, j) => add({ c }, (j - (r.length - 1) / 2) * 1.03, -1.05 + i * 1.03, 1)));
    add({ c: '', act: 'hint', label: labels[0] }, -1.56, 2.04, 3);
    add({ c: '', act: 'del', label: labels[1] }, 1.56, 2.04, 3);
  };
  const breakKey = (k, hard) => {
    if (k.state == 2) return;
    const wp = k.o.getWorldPosition(V());
    clearFrag(k);
    k.o.visible = false;
    const fr = k.w > 1 ? FW : FR[(R() * 3) | 0];
    if (hard) {
      k.state = 2;
      spray(fr, wp, [k.m, inner], kb.quaternion, 1);
    } else {
      k.state = 1;
      const g = new THREE.Group();
      g.position.copy(k.o.position);
      const gone = (R() * fr.length) | 0;
      fr.forEach((f, i) => {
        if (i == gone || R() < 0.18) {
          chunk(f.g, wp.clone().add(f.mid), [k.m, inner], kb.quaternion, 0.7);
          return;
        }
        const o = mesh(f.g, [k.m, inner]);
        o.position.copy(f.mid).multiplyScalar(rnd(1.06, 1.26));
        o.position.y += rnd(-0.12, 0.04);
        o.rotation.set(rnd(-0.16, 0.16), rnd(-0.2, 0.2), rnd(-0.16, 0.16));
        g.add(o);
      });
      keyGroup.add(g);
      k.frag = g;
    }
  };
  const clearFrag = (k) => {
    if (k.frag) {
      keyGroup.remove(k.frag);
      k.frag = null;
    }
  };
  const heal = () =>
    keys.forEach((k, i) => {
      if (k.state)
        after(i * 0.012, () => {
          clearFrag(k);
          k.state = 0;
          k.o.visible = true;
          k.y = -0.5;
          k.v = 0;
        });
    });

  // ---------- answer rail
  let rail = [],
    railG = new THREE.Group();
  railG.position.set(0, 0.52, -2.38);
  kb.add(railG);
  const setRail = (n) => {
    rail.forEach((r) => r.cap && kb.remove(r.cap));
    railG.children[0]?.geometry.dispose();
    railG.clear();
    const p = Math.min(1.03, 10.6 / n),
      slot = rbox(0.94 * Math.min(1, p), 0.14, 0.98, 0.06, dark);
    rail = Array.from({ length: n }, (_, i) => {
      const h = i ? slot.clone() : slot;
      h.position.set((i - (n - 1) / 2) * p, -0.06, 0);
      h.rotation.x = 0.62;
      railG.add(h);
      return { x: (i - (n - 1) / 2) * p, s: Math.min(1, p * 0.97), cap: null };
    });
  };
  const slotPos = (i) => V(rail[i].x, 0.86, -2.2);
  const press = (c) => {
    const k = keys.find((k) => k.c == c);
    emit('key', { x: k ? k.x : 0 });
    if (!k) return null;
    k.v = -11;
    k.down = 0.07;
    return k;
  };
  const fly = (c, i, cb, lock) => {
    const k = press(c),
      o = mesh(G1, lock ? capMat(c).clone() : capMat(c)),
      r = rail[i],
      a = k ? V(k.x * keyGroup.scale.x, 0.5, k.z) : V(0, 3, 0),
      b = slotPos(i);
    if (lock) o.material.color.set(0xffd23d);
    r.cap = o;
    kb.add(o);
    tween(
      calm ? 0.01 : 0.26,
      (t) => {
        const e = t * t * (3 - 2 * t);
        o.position.lerpVectors(a, b, e);
        o.position.y += Math.sin(t * Math.PI) * 1.25;
        o.rotation.set(0.62 * e, 0, 0);
        const q = 0.8 + 0.2 * e;
        o.scale.set(q * r.s, q, q);
      },
      () => {
        emit('land', { x: r.x, n: i });
        const w = kb.localToWorld(b.clone());
        sparks(w, 8, 3.2);
        part(3, w, V(0, 0, 0), 0.7, 1.5, 0.14, 0, 0);
        tween(0.14, (t) => {
          o.position.y = b.y - 0.09 * Math.sin(t * Math.PI);
        });
        cb && cb();
      },
    );
  };
  const drop = (i, melt) => {
    const r = rail[i],
      o = r.cap;
    if (!o) return;
    r.cap = null;
    const p = o.position.clone();
    if (melt) {
      emit('melt', { x: p.x });
      burst(kb.localToWorld(p.clone()), 0.35);
    }
    tween(
      0.35,
      (t) => {
        o.position.y = p.y - t * t * 0.9;
        o.position.z = p.z + t * 0.5;
        if (melt) o.scale.set(r.s * (1 + t * 0.5), Math.max(0.05, 1 - t), 1 + t * 0.5);
        else o.scale.setScalar(Math.max(0.01, 1 - t));
      },
      () => kb.remove(o),
    );
  };

  // ---------- rigid debris
  const deb = [],
    qn = new THREE.Quaternion(),
    vv = V(),
    up = V(0, 1, 0);
  const chunk = (g, p, m, q, pw = 1, sc0 = 1) => {
    if (deb.length > 230) {
      const d = deb.shift();
      sc.remove(d.o);
    }
    const o = mesh(g, m);
    o.position.copy(p);
    if (q) o.quaternion.copy(q);
    o.scale.setScalar(sc0);
    o.castShadow = deb.length < 70;
    sc.add(o);
    const d = {
      o,
      v: V(rnd(-3.4, 3.4), rnd(4, 10.5), rnd(-1.5, 5.5)).multiplyScalar(pw),
      w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)),
      t: 0,
      l: rnd(2, 3.6),
      s: sc0,
    };
    deb.push(d);
    return d;
  };
  const spray = (fr, p, m, q, pw) =>
    fr.forEach((f) => chunk(f.g, p.clone().add(f.mid.clone().applyQuaternion(q || qn)), m, q, pw));
  const stepDeb = (dt) => {
    for (let i = deb.length - 1; i >= 0; i--) {
      const d = deb[i],
        o = d.o;
      d.t += dt;
      if (d.t > d.l) {
        sc.remove(o);
        deb.splice(i, 1);
        continue;
      }
      if (d.hot && R() < dt * 22) part(0, o.position, dirv(0.3), 0.2 * d.s, -0.2, 0.3, -1, 1);
      d.v.y -= 22 * dt;
      o.position.addScaledVector(d.v, dt);
      o.rotation.x += d.w.x * dt;
      o.rotation.y += d.w.y * dt;
      o.rotation.z += d.w.z * dt;
      vv.copy(o.position);
      kb.worldToLocal(vv);
      const on = Math.abs(vv.x) < W / 2 && vv.z > -3 && vv.z < 2.9,
        lim = vv.z < -1.8 ? 0.5 : 0.68;
      if (on && vv.y < lim && vv.y > -0.6 && d.v.y < 0) {
        vv.y = lim;
        kb.localToWorld(vv);
        o.position.copy(vv);
        d.v.y *= -0.38;
        d.v.x *= 0.75;
        d.v.z = d.v.z * 0.7 + 0.6;
        d.w.multiplyScalar(0.6);
      }
      if (o.position.y < FLOOR + 0.12) {
        o.position.y = FLOOR + 0.12;
        d.v.y *= -0.35;
        d.v.x *= 0.65;
        d.v.z *= 0.65;
        d.w.multiplyScalar(0.5);
      }
      if (d.t > d.l - 0.4) o.scale.setScalar(d.s * Math.max(0.01, (d.l - d.t) / 0.4));
    }
  };

  // ---------- particles: fire, smoke, sparks, flash in one instanced draw
  const N = 720,
    pg = new THREE.InstancedBufferGeometry(),
    A = {};
  pg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  pg.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [k, n] of [
    ['aP', 3],
    ['aV', 3],
    ['aD', 4],
  ]) {
    A[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n);
    A[k].setUsage(THREE.DynamicDrawUsage);
    pg.setAttribute(k, A[k]);
  }
  const pu = {
    A: { value: new THREE.Color() },
    B: { value: new THREE.Color() },
    C: { value: new THREE.Color() },
    S: { value: new THREE.Color() },
  };
  const pm = new THREE.ShaderMaterial({
    uniforms: pu,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    toneMapped: false,
    vertexShader: `attribute vec3 aP,aV;attribute vec4 aD;varying vec2 u;varying vec3 d;void main(){u=position.xy;d=vec3(aD.y,aD.z,aD.w);vec4 m=viewMatrix*vec4(aP,1.);vec2 q=position.xy;if(aD.w>1.5&&aD.w<2.5){vec2 a=(viewMatrix*vec4(aV,0.)).xy;float L=length(a);a=L>.01?a/L:vec2(0,1);q=a*q.y*aD.x*(1.+L*.55)+vec2(-a.y,a.x)*q.x*aD.x*.38;}else{float r=aD.z*40.+aD.y*(aD.z-.5)*2.5,c=cos(r),s=sin(r);q=mat2(c,s,-s,c)*q*aD.x;}m.xy+=q;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform vec3 A,B,C,S;varying vec2 u;varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float b(vec2 p){return n(p)*.5+n(p*2.1+3.)*.3+n(p*4.3+7.)*.2;}
void main(){float r=length(u),t=d.x;if(r>1.)discard;vec3 c;float a,k=0.;if(d.z>2.5){a=pow(1.-r,2.2)*(1.-t);c=mix(B,A,1.-r);k=.7;}else if(d.z>1.5){a=(1.-r)*1.8*(1.-t*t);c=mix(B,A,1.-t);k=.3;}else{float ed=smoothstep(1.,.78,r),f=b(u*1.9+d.y*50.+vec2(0.,-t*1.4)),s=ed*smoothstep(1.,.25,r+(f-.5)*1.25);if(d.z<.5){float e=clamp(s*(1.55-t*1.75)+(f-.5)*.9,0.,1.);c=mix(S*.55,C,smoothstep(.08,.34,e));c=mix(c,B,smoothstep(.34,.62,e));c=mix(c,A,smoothstep(.62,.92,e));a=s*(1.-smoothstep(.55,1.,t));k=.12*e;}else{float l=clamp(.5+dot(u,vec2(-.35,.45))+(f-.5)*1.3,0.,1.);c=mix(S*.45,S*1.5+.1,l);a=s*.5*(1.-t)*smoothstep(0.,.12,t);}}a=clamp(a,0.,1.);gl_FragColor=vec4(c*a,a*(1.-k));}`,
  });
  const pmesh = new THREE.Mesh(pg, pm);
  pmesh.frustumCulled = false;
  pmesh.renderOrder = 20;
  sc.add(pmesh);
  const ps = [];
  const part = (ty, p, v, sz, gr, l, g, dr) => {
    if (ps.length >= N) ps.shift();
    ps.push({ ty, p: p.clone(), v, sz, gr, l, t: 0, g, dr, s: R() });
  };
  const q = calm ? 0.35 : 1,
    dirv = (s, u = 0) =>
      V(rnd(-1, 1), rnd(-1, 1) + u, rnd(-1, 1))
        .normalize()
        .multiplyScalar(s);
  const sparks = (p, n, s) => {
    for (let i = 0; i < n * q; i++)
      part(2, p, dirv(rnd(0.4, 1.3) * s, 0.7), rnd(0.07, 0.16), 0, rnd(0.35, 1.05), 13, 0.8);
  };
  const puff = (p, n, s) => {
    for (let i = 0; i < n * q; i++) part(1, p, dirv(rnd(0.5, 1.5), 0.2), s, 1.2, rnd(0.3, 0.6), -1, 3);
  };
  const rings = [],
    ringG = new THREE.RingGeometry(0.9, 1, 64);
  const ring = (p, s, flat) => {
    const o = new THREE.Mesh(
      ringG,
      new THREE.MeshBasicMaterial({
        color: pu.A.value,
        transparent: true,
        opacity: 0.35,
        side: 2,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      }),
    );
    o.position.copy(p);
    if (flat) o.rotation.x = -Math.PI / 2 + kb.rotation.x;
    else o.quaternion.copy(cam.quaternion);
    o.renderOrder = 18;
    sc.add(o);
    tween(
      0.42,
      (t) => {
        o.scale.setScalar(0.2 + s * ease(t));
        o.material.opacity = 0.38 * (1 - t);
      },
      () => sc.remove(o),
    );
  };
  const burst = (p, w, quiet) => {
    if (!quiet) part(3, p, V(0, 0, 0), 3.4 * w * (calm ? 0.5 : 1), 2, 0.2, 0, 0);
    for (let i = 0; i < 22 * w * q + 4; i++)
      part(
        0,
        p.clone().add(dirv(0.5 * w)),
        dirv(rnd(1.5, 9) * w, 0.45),
        rnd(0.55, 1.25) * w,
        1.7 * w,
        rnd(0.5, 1.15),
        -3,
        3,
      );
    for (let i = 0; i < 9 * w * q; i++)
      part(
        1,
        p.clone().add(dirv(0.5 * w)),
        dirv(rnd(1, 3.4) * w, 0.6),
        rnd(0.6, 1.1) * w,
        1.5 * w,
        rnd(0.7, 1.4),
        -2.4,
        2,
      );
    sparks(p, 34 * w, 8 * Math.sqrt(w));
    boom.position.copy(p);
    boom.position.z += 1.5;
    boom.intensity = 130 * w;
    if (!calm) shake = Math.max(shake, 0.34 * w);
  };
  const stepP = (dt) => {
    const pos = A.aP.array,
      vel = A.aV.array,
      dat = A.aD.array;
    let j = 0;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.t += dt;
      if (p.t >= p.l) {
        ps.splice(i, 1);
        continue;
      }
      p.v.multiplyScalar(Math.max(0, 1 - p.dr * dt));
      p.v.y -= p.g * dt;
      p.p.addScaledVector(p.v, dt);
      p.sz += p.gr * dt;
    }
    ps.sort((a, b) => (a.ty == 1 ? 0 : 1) - (b.ty == 1 ? 0 : 1));
    for (const p of ps) {
      pos.set([p.p.x, p.p.y, p.p.z], j * 3);
      vel.set([p.v.x, p.v.y, p.v.z], j * 3);
      dat.set([p.sz, p.t / p.l, p.s, p.ty], j * 4);
      j++;
    }
    pg.instanceCount = j;
    for (const k in A) A[k].needsUpdate = true;
  };

  // ---------- monsters: rigid head and body cutouts, each on a critically damped spring
  const TX = {},
    loader = new THREE.TextureLoader();
  const prepared = [];
  // textures of one world; the whole monster for the final explosion is assembled from its body and head
  const prepare = (w) =>
    (prepared[w] ??= Assets.load(WORLDS[w].file)
      .then(({ pictures }) =>
        Promise.all(
          Object.keys(pictures).map(
            (f) =>
              new Promise((ok, no) =>
                loader.load(
                  pictures[f],
                  (t) => {
                    t.anisotropy = 8;
                    TX[f] = t;
                    gl.initTexture(t);
                    ok();
                  },
                  0,
                  no,
                ),
              ),
          ),
        ),
      )
      .then(() => {
        const d = DEF[w],
          b = TX[d.k + '-b'].image,
          c = document.createElement('canvas');
        c.width = b.width;
        c.height = b.height;
        const x = c.getContext('2d');
        x.drawImage(b, 0, 0);
        x.drawImage(TX[d.h[1]].image, 0, 0, b.width, b.height);
        TX[d.full] = new THREE.CanvasTexture(c);
        gl.initTexture(TX[d.full]);
        delete PACKS[WORLDS[w].file].pictures;
      })
      .catch((e) => {
        prepared[w] = null;
        throw e;
      }));
  const DEF = [
    {
      k: 'robo',
      h: ['robo0-h', 'robo1-h'],
      full: 'robo',
      c: ['#fff6cf', '#ffb02e', '#e8501a', '#7d6650'],
      rock: 0x4e9d98,
      hot: 0xff7a2a,
      inn: 0x8a5233,
      glow: 0xff7a30,
    },
    {
      k: 'lava',
      h: ['lava0-h', 'lava1-h'],
      full: 'lava',
      f: 'fist',
      c: ['#fff3b0', '#ffa21f', '#e33a08', '#5b4a45'],
      rock: 0x40322e,
      hot: 0xff5a10,
      inn: 0x8f6a4c,
      glow: 0xff5c12,
    },
    {
      k: 'storm',
      h: ['storm1-h', 'storm1-h'],
      full: 'storm',
      c: ['#ffffff', '#ffe98a', '#8a63f0', '#7766b0'],
      rock: 0x4a3a92,
      hot: 0xffe98a,
      inn: 0x7fa4e8,
      glow: 0xb79cff,
    },
  ];
  const BS = 8.9,
    bu = { t: { value: 0 }, hit: { value: 0 }, heat: { value: 0 }, ex: { value: 0 }, fl: { value: 0 } };
  const frag = `uniform sampler2D m;uniform float t,hit,heat,ex,fl;varying vec2 u;void main(){vec2 w=u;w.x+=fl*smoothstep(.84,.97,u.y)*sin(t*8.+u.y*34.)*.007;vec4 c=texture2D(m,w);if(c.a<.02)discard;float g=clamp((max(c.r,c.g)-min(c.b,min(c.r,c.g))-.35)*2.,0.,1.)*smoothstep(.55,.95,c.r);c.rgb+=g*c.rgb*(.16*sin(t*1.745)+.1+heat*.55);c.rgb=mix(c.rgb,vec3(1.,.95,.85),hit*.6);float e=smoothstep(0.,.02,u.x)*smoothstep(1.,.98,u.x);gl_FragColor=vec4(c.rgb,c.a*e);}`;
  const part2D = (o, y) => {
    const u = { ...bu, m: { value: null } },
      q = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShaderMaterial({
          uniforms: u,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          fragmentShader: frag,
          vertexShader:
            'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        }),
      );
    q.renderOrder = o;
    q.position.y = y;
    return q;
  };
  const NECK = 0.45,
    boss = new THREE.Group(),
    head = new THREE.Group(),
    bodyP = part2D(5, 0.5),
    headP = part2D(6, 0.5 - NECK);
  head.position.y = NECK;
  head.add(headP);
  boss.add(bodyP, head);
  sc.add(boss);
  const shadowB = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 5),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;void main(){gl_FragColor=vec4(.05,.03,.06,.42*pow(max(0.,1.-length(u)),1.3));}',
    }),
  );
  shadowB.rotation.x = -Math.PI / 2;
  shadowB.position.set(0, FLOOR + 0.02, -3.6);
  sc.add(shadowB);
  // shattered version of the monster: jittered tiles animated in the vertex shader
  const sg = (() => {
    const n = 13,
      P = [],
      U = [],
      C = [],
      S = [],
      pt = [];
    for (let y = 0; y <= n; y++)
      for (let x = 0; x <= n; x++)
        pt.push([(x + (x % n ? rnd(-0.38, 0.38) : 0)) / n, (y + (y % n ? rnd(-0.38, 0.38) : 0)) / n]);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const a = y * (n + 1) + x,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        for (const t of R() < 0.5
          ? [
              [a, b, d],
              [a, d, c],
            ]
          : [
              [a, b, c],
              [b, d, c],
            ]) {
          const m = [0, 1].map((i) => (pt[t[0]][i] + pt[t[1]][i] + pt[t[2]][i]) / 3),
            s = [R(), R(), R()];
          for (const i of t) {
            P.push(pt[i][0] - 0.5, pt[i][1] - 0.5, 0);
            U.push(...pt[i]);
            C.push(m[0] - 0.5, m[1] - 0.5);
            S.push(...s);
          }
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setAttribute('c', new THREE.Float32BufferAttribute(C, 2));
    g.setAttribute('s', new THREE.Float32BufferAttribute(S, 3));
    return g;
  })();
  const shat = new THREE.Mesh(
    sg,
    new THREE.ShaderMaterial({
      uniforms: { ...bu, m: { value: null } },
      transparent: true,
      side: 2,
      toneMapped: false,
      fragmentShader: frag,
      vertexShader: `attribute vec2 c;attribute vec3 s;uniform float ex;varying vec2 u;mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}void main(){u=uv;vec3 q=position-vec3(c,0.);float e=ex;q=rz((s.x-.5)*12.*e)*rx((s.y-.5)*16.*e)*q*(1.-.35*e);vec2 o=c-vec2(0.,.12);vec3 v=vec3(o*(1.3+s.z*1.6)+(s.xy-.5)*.7,.25+s.z*.9);q+=vec3(c,0.)+v*e+vec3(0.,.5*e-1.55*e*e,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    }),
  );
  shat.visible = false;
  shat.renderOrder = 7;
  shat.frustumCulled = false;
  sc.add(shat);
  const fistM = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: 2 }),
  );
  fistM.renderOrder = 8;
  fistM.visible = false;
  sc.add(fistM);
  // springs: x value, v speed, t target. All share close frequencies so parts settle together.
  const sp = (w) => ({ x: 0, v: 0, t: 0, w }),
    M = { y: sp(13), z: sp(13), rz: sp(13), hr: sp(16), hx: sp(16), hy: sp(16) };
  const kick = (k, peak) => {
      M[k].v += peak * 2.718 * M[k].w;
    },
    pose = (o) => {
      for (const k in o) M[k].t = o[k];
    },
    rest = () => {
      for (const k in M) M[k].t = 0;
    };
  const B = { w: 0, roar: 0, amp: 0, near: 0, nearS: 0, rise: 0, lookT: 0, pain: 0, blink: 0, next: 2 };
  let rockM, hotM;
  const face = () => {
    const f = DEF[B.w].h[B.roar > 0 ? 1 : 0];
    headP.material.uniforms.m.value = TX[B.pain > 0 || B.blink > 0 ? f.replace('-h', '-x') : f];
  };
  const roar = (s = 1, mute) => {
    B.roar = s;
    B.amp = 1;
    M.hy.v += 0.25;
    face();
    if (!mute) emit('roar', { x: 0 });
  };
  const ember = new THREE.PointLight(0xff7a30, 34, 11, 1.5);
  ember.position.set(0, 1.7, -2.5);
  sc.add(ember);
  // ---------- keyboard dressed in the monster's own material
  const dress = new THREE.Group();
  kb.add(dress);
  const tile = (n, rgb) => {
    const t = TX[n];
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const setWorld = (w) => {
    world = w;
    const d = DEF[w],
      k = d.k,
      skin = (m) => {
        m.color.set(0xffffff);
        m.map = tile(k + '-c', 1);
        m.bumpMap = tile(k + '-n');
        m.bumpScale = [5, 9, 8][w];
        m.roughness = [0.55, 0.88, 0.85][w];
        m.metalness = [0.45, 0, 0][w];
        m.emissiveMap = w ? tile(k + '-e', 1) : null;
        m.emissive.set(w ? 0xffffff : 0);
        m.needsUpdate = true;
      };
    skin(caseM);
    caseM.clearcoat = w ? 0 : 0.25;
    skin(wellM);
    wellM.color.set([0x6b5c50, 0x777070, 0x8a80b0][w]);
    dark.color.set([0x17100c, 0x120a08, 0x120c2c][w]);
    inner.color.set(d.inn);
    inner.emissive.set([0, 0x7a1e00, 0x1c2b66][w]);
    stemM.color.set([0x9a4a22, 0xff6a18, 0xffe98a][w]);
    stemM.emissive.set([0x200a00, 0xd23c00, 0x8a6a20][w]);
    ember.color.set(d.glow);
    dress.traverse((o) => o.geometry?.dispose());
    dress.clear();
    let sd = 11 + w;
    const rr = (a, b) => {
        sd = (sd * 16807) % 2147483647;
        return a + (sd / 2147483647) * (b - a);
      },
      put = (g, m, x, y, z, s, rx = 0, ry = 0, rz = 0) => {
        const o = mesh(g, m);
        o.position.set(x, y, z);
        o.scale.setScalar(s);
        o.rotation.set(rx, ry, rz);
        dress.add(o);
        return o;
      };
    const edge = [];
    for (let x = -5.5; x <= 5.5; x += 0.92) edge.push([x, -3.15, 1]);
    for (let z = -2.4; z <= 2.7; z += 0.85) edge.push([-5.78, z, 0], [5.78, z, 0]);
    for (let x = -5.3; x <= 5.4; x += 1.1) edge.push([x, 2.9, 2]);
    if (w == 0) {
      const steel = new THREE.MeshStandardMaterial({ color: 0x8d7768, roughness: 0.42, metalness: 0.75 }),
        bolt = new THREE.CylinderGeometry(0.19, 0.21, 0.17, 6),
        pipe = new THREE.MeshStandardMaterial({ color: 0x5b3a28, roughness: 0.5, metalness: 0.6 });
      for (const [x, z, y] of [
        [-5.35, -2.45, 0.46],
        [5.35, -2.45, 0.46],
        [-5.5, -1.2, 0],
        [5.5, -1.2, 0],
        [-5.5, 2.55, 0],
        [5.5, 2.55, 0],
        [-5.5, 0.7, 0],
        [5.5, 0.7, 0],
        [-2.8, 2.72, 0],
        [0, 2.72, 0],
        [2.8, 2.72, 0],
      ])
        put(bolt, steel, x, y - 0.08, z, 0.9, 0, rr(0, 3));
      for (const s of [-1, 1])
        for (const o of [0, 0.24]) {
          const c = new THREE.CatmullRomCurve3([
            V(s * (5.75 + o * 0.4), -0.15, -2.9),
            V(s * (6.05 + o), -0.3 + o, -1.6),
            V(s * (6.02 + o), -0.45 + o, 0.8),
            V(s * (5.7 + o * 0.4), -0.6, 2.2),
          ]);
          put(new THREE.TubeGeometry(c, 24, 0.1, 8), pipe, 0, 0, 0, 1);
        }
      const lamp = put(
        new THREE.SphereGeometry(0.2, 20, 14),
        new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xd01505, roughness: 0.2 }),
        4.95,
        0.5,
        -2.45,
        1,
      );
      lamp.scale.set(1, 0.8, 1);
      lamp.position.x = 4.6;
    }
    if (w == 1) {
      const rock = new THREE.MeshStandardMaterial({ color: 0x4b403c, roughness: 0.92, flatShading: true });
      for (const [x, z, b] of edge)
        for (let i = 0; i < (b == 2 ? 1 : 2); i++)
          put(
            ROCK[rr(0, ROCK.length) | 0].g,
            rock,
            x + rr(-0.25, 0.25),
            (b == 1 ? -0.1 : -0.75) + rr(-0.25, 0.2),
            z + rr(-0.12, 0.15),
            rr(0.85, 1.6),
            rr(0, 6),
            rr(0, 6),
            rr(0, 6),
          );
    }
    if (w == 2) {
      const puffM = new THREE.MeshStandardMaterial({
          color: 0x484072,
          bumpMap: tile('storm-n'),
          bumpScale: 5,
          roughness: 1,
          emissive: 0x0e0a22,
        }),
        ball = new THREE.SphereGeometry(0.5, 20, 16),
        ice = new THREE.MeshPhysicalMaterial({
          color: 0xaed0ff,
          roughness: 0.12,
          clearcoat: 1,
          flatShading: true,
          emissive: 0x1d2e66,
        }),
        sh = new THREE.ConeGeometry(0.24, 1.1, 6);
      for (const [x, z, b] of edge)
        for (let i = 0; i < 2; i++)
          put(
            ball,
            puffM,
            x + rr(-0.3, 0.3),
            (b == 1 ? -0.2 : -0.72) + rr(-0.2, 0.15),
            z + rr(-0.15, 0.12),
            rr(0.75, 1.35),
            rr(0, 6),
            rr(0, 6),
            0,
          );
      for (const s of [-1, 1]) {
        put(sh, ice, s * 5.55, 0.72, -2.75, 1.15, -0.15, 0, -s * 0.42);
        put(sh, ice, s * 5.15, 0.62, -2.95, 0.75, -0.25, 1, -s * 0.15);
        put(sh, ice, s * 5.85, 0.4, -2.2, 0.7, 0, 2, -s * 0.7);
      }
    }
  };
  const setBoss = (w) => {
    B.w = w;
    const d = DEF[w];
    ['A', 'B', 'C', 'S'].forEach((k, i) => pu[k].value.setStyle(d.c[i], THREE.LinearSRGBColorSpace));
    rockM = new THREE.MeshStandardMaterial({
      color: d.rock,
      roughness: 0.75,
      flatShading: true,
      metalness: w ? 0 : 0.5,
    });
    hotM = new THREE.MeshBasicMaterial({ color: d.hot });
    bodyP.material.uniforms.m.value = TX[d.k + '-b'];
    shat.material.uniforms.m.value = TX[d.full];
    bu.fl.value = w == 1 ? 1 : 0;
    if (d.f) {
      fistM.material.map = TX[d.f];
      fistM.material.color.set(0xb5a6a0);
      fistM.material.needsUpdate = true;
    }
    boom.color.set(d.c[1]);
    bu.ex.value = 0;
    bu.hit.value = 0;
    shat.visible = false;
    boss.visible = true;
    B.near = B.nearS = 0;
    clearWounds();
    B.pain = 0;
    roar(1.6);
    B.amp = 0;
    B.rise = 1;
    tween(
      calm ? 0.01 : 0.6,
      (t) => {
        B.rise = (1 - t) ** 3;
      },
      () => {
        B.rise = 0;
        B.amp = 1;
        kick('y', -0.16);
        kick('hy', -0.02);
        if (!calm) shake = 0.14;
        kbKick = 0.35;
        for (let i = 0; i < 10; i++) part(1, V(rnd(-5, 5), 0, -3), V(rnd(-1, 1), rnd(0.5, 2), 1), 1, 1.2, 1.1, 0, 2);
      },
    );
  };
  // painted damage: cracks for the keyboard tray and wounds for the monsters
  const dmg = {};
  const damage = (w, wound) => {
    const id = w + (wound ? 'w' : 'k') + ((R() * 3) | 0);
    if (dmg[id]) return dmg[id];
    const S = 256,
      c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d'),
      C = S / 2,
      hot = [
        ['#ffd27a', '#ff7a1f', '#5a1c05'],
        ['#fff0a0', '#ff7a14', '#8a1c00'],
        ['#ffffff', '#ffe98a', '#7a4cf0'],
      ][w];
    x.lineCap = 'round';
    x.lineJoin = 'round';
    const P = [];
    for (let i = 0, n = wound ? 6 : 13; i < n; i++) {
      let a = (i / n) * 6.283 + rnd(-0.25, 0.25),
        q = [[C, C]],
        L = rnd(0.5, 1) * (wound ? 0.75 : 0.95);
      for (let k = 1; k < 8; k++) {
        a += rnd(-0.32, 0.32);
        const l = q[k - 1];
        q.push([l[0] + (Math.cos(a) * C * L) / 7.6, l[1] + (Math.sin(a) * C * L) / 7.6]);
        if (k == 3 && R() < 0.7) {
          let a2 = a + (R() < 0.5 ? 0.8 : -0.8),
            b = [q[k]];
          for (let m = 1; m < 4; m++) {
            a2 += rnd(-0.3, 0.3);
            b.push([b[m - 1][0] + Math.cos(a2) * C * 0.11, b[m - 1][1] + Math.sin(a2) * C * 0.11]);
          }
          P.push([b, 0.55]);
        }
      }
      P.push([q, 1]);
    }
    const draw = (col, wd, blur) => {
      x.strokeStyle = col;
      x.shadowColor = col;
      x.shadowBlur = blur;
      for (const [q, g] of P)
        for (let k = 1; k < q.length; k++) {
          x.lineWidth = Math.max(0.8, wd * g * (1 - k / q.length));
          x.beginPath();
          x.moveTo(...q[k - 1]);
          x.lineTo(...q[k]);
          x.stroke();
        }
      x.shadowBlur = 0;
    };
    const blob = (rad, col) => {
      x.fillStyle = col;
      x.beginPath();
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * 6.283,
          q = rad * (1 + 0.22 * Math.sin(a * 3 + w) + 0.16 * Math.sin(a * 7 + 1) + (i % 2 ? 0.1 : -0.06));
        x.lineTo(C + Math.cos(a) * q, C + Math.sin(a) * q);
      }
      x.closePath();
      x.fill();
    };
    draw('#0c0606', wound ? 15 : 20, 8);
    x.shadowColor = '#0c0606';
    x.shadowBlur = 14;
    blob(wound ? 50 : 56, '#120909');
    x.shadowBlur = 0;
    draw(hot[2], wound ? 8 : 11, 10);
    draw(hot[1], wound ? 4.5 : 6, 6);
    draw(hot[0], wound ? 1.8 : 2.4, 2);
    const g = x.createRadialGradient(C, C, 2, C, C, wound ? 44 : 52);
    g.addColorStop(0, hot[0]);
    g.addColorStop(0.35, hot[1]);
    g.addColorStop(0.8, hot[2]);
    g.addColorStop(1, '#120909');
    if (w == 0) {
      blob(40, '#241510');
      x.strokeStyle = '#cdbfae';
      x.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = rnd(0, 6.28);
        x.beginPath();
        x.arc(C, C, rnd(36, 50), a, a + rnd(0.3, 0.7));
        x.stroke();
      }
      for (let i = 0; i < 4; i++) {
        x.strokeStyle = ['#c43a22', '#d8a12a', '#3a6fb0', '#151515'][i];
        x.lineWidth = 5;
        x.beginPath();
        x.moveTo(C + rnd(-22, 22), C - 20);
        x.bezierCurveTo(C + rnd(-30, 30), C, C + rnd(-34, 34), C + 20, C + rnd(-26, 26), C + rnd(28, 46));
        x.stroke();
      }
      const g2 = x.createRadialGradient(C, C - 6, 1, C, C - 6, 26);
      g2.addColorStop(0, '#ffcf7a');
      g2.addColorStop(1, '#ff6a1000');
      x.fillStyle = g2;
      x.fillRect(0, 0, S, S);
    } else blob(wound ? 38 : 46, g);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace;
    return (dmg[id] = t);
  };
  // wounds are clipped to the head's own outline
  const woundMat = (w) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { d: { value: damage(w, 1) }, h: { value: TX[DEF[w].h[1]] }, k: { value: 1 } },
      vertexShader:
        'uniform vec2 O;uniform vec3 R;varying vec2 a,b;void main(){a=uv;vec2 p=vec2(R.x*position.x-R.y*position.y,R.y*position.x+R.x*position.y)*R.z+O;b=vec2(p.x+.5,p.y+' +
        NECK.toFixed(3) +
        ');gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform sampler2D d,h;uniform float k;varying vec2 a,b;void main(){vec4 c=texture2D(d,a);gl_FragColor=vec4(c.rgb*k,c.a*smoothstep(.5,.95,texture2D(h,b).a));\n#include <colorspace_fragment>\n}',
    });
  const sheet = (w, wound, size) => {
    const o = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: damage(w, wound), transparent: true, depthWrite: false, toneMapped: false }),
    );
    o.rotation.z = rnd(0, 6.28);
    return o;
  };
  const wounds = [],
    clearWounds = () => {
      wounds.forEach((o) => head.remove(o));
      wounds.length = 0;
    };
  const crater = (lp) => {
    const o = sheet(B.w, 0, 5);
    o.rotation.set(-Math.PI / 2, 0, rnd(0, 6.28));
    o.position.set(lp.x, -0.02, lp.z);
    o.renderOrder = 2;
    kb.add(o);
    const g = new THREE.Color();
    tween(
      3.5,
      (t) => {
        const k = t < 0.03 ? t / 0.03 : 1;
        o.scale.setScalar(0.5 + 0.5 * k);
        g.setScalar(1 + 0.5 * Math.exp(-t * 9));
        o.material.color.copy(g);
        o.material.opacity = t > 0.75 ? (1 - t) * 4 : 1;
      },
      () => kb.remove(o),
    );
    craters.push(o);
  };
  const craters = [];
  const ballG = new THREE.SphereGeometry(0.16, 10, 8),
    boltG = new THREE.CylinderGeometry(0.15, 0.16, 0.14, 6),
    plateG = new THREE.BoxGeometry(0.55, 0.07, 0.38),
    iceG = new THREE.ConeGeometry(0.13, 0.5, 5),
    steelM = new THREE.MeshStandardMaterial({ color: 0x9a8576, roughness: 0.4, metalness: 0.8 }),
    iceM = new THREE.MeshPhysicalMaterial({
      color: 0xb8d8ff,
      roughness: 0.1,
      clearcoat: 1,
      flatShading: true,
      emissive: 0x24386e,
    }),
    moltenM = new THREE.MeshBasicMaterial({ color: 0xff8a1e, toneMapped: false });
  // what flies off: bolts and plates, rock and molten drops, or ice and cloud
  const gore = (p, n, pw, out) => {
    for (let i = 0; i < n * q; i++) {
      const a = p.clone().add(dirv(0.3));
      let d;
      if (B.w == 0) d = chunk(i % 3 ? boltG : plateG, a, i % 3 ? steelM : caseM, null, pw, rnd(0.7, 1.3));
      else if (B.w == 1) {
        if (i % 2) d = chunk(ROCK[(R() * ROCK.length) | 0].g, a, [rockM, hotM], null, pw, rnd(0.4, 0.9));
        else {
          d = chunk(ballG, a, moltenM, null, pw, rnd(0.5, 1.2));
          d.hot = 1;
        }
      } else {
        d = chunk(iceG, a, iceM, null, pw, rnd(0.6, 1.3));
        if (i % 2) part(1, a, dirv(rnd(1, 4), 0.3), rnd(0.3, 0.6), 0.8, rnd(0.5, 1), -0.5, 2);
      }
      if (out) d.v.add(out);
    }
  };
  const rocks = (p, n, pw, s) => {
    for (let i = 0; i < n * q; i++) {
      const f = ROCK[(R() * ROCK.length) | 0];
      chunk(f.g, p.clone().add(dirv(0.7)), [rockM, hotM], null, pw, rnd(0.5, 1.3) * s);
    }
  };

  // ---------- set pieces, timed on one beat
  const BEAT = 0.15,
    ios = (t) => t * t * (3 - 2 * t);
  const tube = (P, rad, m) => {
    const o = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.05), P.length * 5, rad, 5),
      m,
    );
    o.renderOrder = 19;
    return o;
  };
  const coreM = new THREE.MeshBasicMaterial({ color: 0xfffdf0, toneMapped: false }),
    haloM = new THREE.MeshBasicMaterial({
      color: 0xa98bff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      toneMapped: false,
    }),
    halo2M = new THREE.MeshBasicMaterial({
      color: 0xffe98a,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      toneMapped: false,
    });
  const bolt = (a, b, k = 1, life = 0.13) => {
    const L = a.distanceTo(b),
      n = Math.max(4, Math.min(12, (L * 1.6) | 0)),
      P = [a.clone()],
      g = new THREE.Group();
    for (let i = 1; i < n; i++)
      P.push(
        a
          .clone()
          .lerp(b, i / n)
          .add(dirv(Math.min(0.5, L * 0.09))),
      );
    P.push(b.clone());
    g.add(tube(P, 0.17 * k, haloM), tube(P, 0.085 * k, halo2M), tube(P, 0.04 * k, coreM));
    if (L > 3)
      for (let j = 0; j < 3; j++) {
        const i = (1 + R() * (n - 2)) | 0,
          Q = [P[i].clone()];
        for (let m = 1; m < 4; m++) Q.push(Q[m - 1].clone().add(V(rnd(-0.7, 0.7), rnd(-0.8, 0.1), rnd(-0.3, 0.3))));
        g.add(tube(Q, 0.07 * k, haloM), tube(Q, 0.025 * k, coreM));
      }
    sc.add(g);
    after(life, () => {
      sc.remove(g);
      g.children.forEach((c) => c.geometry.dispose());
    });
  };
  let side = 1;
  // robot: a steel press hammer; golem: its fist; storm beast: a thunderhead
  const hammer = new THREE.Group(),
    thunder = new THREE.Group();
  hammer.visible = thunder.visible = false;
  sc.add(hammer, thunder);
  let hamW = 0,
    puffs = [];
  const buildHammer = () => {
    if (hamW) return;
    hamW = 1;
    const skin = new THREE.MeshStandardMaterial({
        map: tile('robo-c', 1),
        bumpMap: tile('robo-n'),
        bumpScale: 5,
        roughness: 0.5,
        metalness: 0.45,
      }),
      chrome = new THREE.MeshStandardMaterial({ color: 0xcfd3d6, roughness: 0.18, metalness: 1 }),
      dk = new THREE.MeshStandardMaterial({ color: 0x4b3a30, roughness: 0.5, metalness: 0.7 });
    const add = (g, m, x, y, z) => {
      const o = g.isMesh ? g : mesh(g, m);
      o.position.set(x, y, z);
      hammer.add(o);
      return o;
    };
    add(rbox(3, 1.5, 2.1, 0.16, skin), 0, 0, 1.05, 0);
    add(rbox(3.25, 0.34, 2.35, 0.1, dk), 0, 0, 0.17, 0);
    add(rbox(2.2, 0.35, 1.6, 0.1, dk), 0, 0, 1.95, 0);
    add(new THREE.CylinderGeometry(0.34, 0.34, 7, 24), chrome, 0, 5.4, 0);
    for (const x of [-0.85, 0.85]) add(new THREE.CylinderGeometry(0.14, 0.14, 7, 14), chrome, x, 5.4, -0.2);
    add(new THREE.CylinderGeometry(0.72, 0.72, 6, 24), skin, 0, 7.2, 0);
    add(new THREE.CylinderGeometry(0.84, 0.84, 0.34, 24), dk, 0, 4.2, 0);
    for (const x of [-1.2, 0, 1.2])
      for (const y of [0.62, 1.5]) {
        const o = add(boltG, steelM, x, y, 1.08);
        o.rotation.x = Math.PI / 2;
      }
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 32;
    const k = c.getContext('2d');
    k.fillStyle = '#d8a021';
    k.fillRect(0, 0, 256, 32);
    k.fillStyle = '#1b1512';
    for (let i = -1; i < 9; i++) {
      k.beginPath();
      k.moveTo(i * 32, 32);
      k.lineTo(i * 32 + 16, 32);
      k.lineTo(i * 32 + 32, 0);
      k.lineTo(i * 32 + 16, 0);
      k.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const o = add(
      new THREE.PlaneGeometry(2.7, 0.28),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }),
      0,
      1.06,
      1.065,
    );
    o.castShadow = false;
  };
  const buildThunder = () => {
    if (puffs.length) return;
    const m = new THREE.MeshStandardMaterial({
        color: 0x3f386a,
        bumpMap: tile('storm-n'),
        bumpScale: 5,
        roughness: 1,
        emissive: 0x8a6cff,
        emissiveIntensity: 0.05,
      }),
      g = new THREE.SphereGeometry(1, 22, 18);
    for (const [x, y, z, k] of [
      [0, 0, 0, 1],
      [-0.95, -0.1, 0.1, 0.78],
      [0.95, -0.05, 0, 0.82],
      [-0.45, 0.5, -0.1, 0.75],
      [0.5, 0.52, -0.2, 0.7],
      [-1.6, -0.15, 0, 0.5],
      [1.62, -0.12, 0.1, 0.52],
      [0.35, -0.3, 0.5, 0.62],
      [-0.4, -0.32, 0.5, 0.58],
    ]) {
      const o = mesh(g, m);
      o.position.set(x, y, z);
      o.userData.k = k;
      thunder.add(o);
      puffs.push(o);
    }
  };
  const smash = (cb, quiet) => {
    side = -side;
    const W0 = B.w,
      lp = V(side * rnd(1.3, 2.5), 0.6, rnd(-0.6, 0.1)),
      hit = kb.localToWorld(lp.clone()),
      sd = side;
    let arc;
    if (W0 == 1) {
      const h = 10.2,
        w = (h * fistM.material.map.image.width) / fistM.material.map.image.height,
        top = hit.clone().add(V(sd * 1.9, 6.2, -2.4));
      fistM.scale.set(sd * w, h, 1);
      fistM.visible = true;
      arc = (e, up) => {
        fistM.position.lerpVectors(top, hit, e);
        fistM.position.x += sd * Math.sin(e * Math.PI) * 0.5;
        fistM.position.y += 3.6 * up;
        fistM.rotation.z = -sd * 0.36 * (1 - e);
      };
    } else if (W0 == 0) {
      buildHammer();
      hammer.visible = true;
      const top = hit.clone().add(V(sd * 0.5, port ? 6.2 : 4.7, -1));
      arc = (e, up, wind) => {
        const u = wind ? Math.ceil(up * 3) / 3 + ((up * 3) % 1 > 0.8 ? -0.0 : 0) : up;
        hammer.position.lerpVectors(top, hit, e);
        hammer.position.y += 4.2 * u - 0.25;
        hammer.rotation.set(0.36 * e, 0, -sd * 0.13 * (1 - e));
      };
    } else {
      buildThunder();
      thunder.visible = true;
      const at = hit.clone().add(V(sd * 0.5, port ? 6.4 : 4.9, -1.1));
      arc = (e, up) => {
        const k = 1 - up;
        thunder.position.copy(at);
        thunder.scale.setScalar(Math.max(0.01, k * (1 + e * 0.12)));
        puffs.forEach((o, i) => o.scale.setScalar(o.userData.k * (1 + 0.04 * Math.sin(now * 9 + i * 2))));
        puffs[0].material.emissiveIntensity = 0.05 + 0.35 * e;
      };
    }
    roar(1.9);
    pose({ y: 0.34, rz: sd * 0.045, hr: sd * 0.05, hx: -sd * 0.008 });
    after(0.1, () => emit('wind', { x: lp.x }));
    if (W0 == 2)
      for (const i of [1.6, 2.7])
        after(BEAT * i, () => {
          const ks = keys.filter((k) => !k.act && !k.state && Math.abs(k.x - lp.x) < 3.4),
            k = ks[(R() * ks.length) | 0];
          if (!k) return;
          const p = k.o.getWorldPosition(V());
          bolt(thunder.position.clone().add(V(rnd(-0.8, 0.8), -0.5, 0.3)), p, 0.75);
          emit('zap', { x: k.x });
          sparks(p, 14, 5);
          breakKey(k, 0);
        });
    tween(
      BEAT * 3,
      (t) => arc(0, 1 - ios(t), 1),
      () => {
        after(BEAT * 0.5, () => {
          pose({ y: -0.3, rz: -sd * 0.06, hr: -sd * 0.07, hx: sd * 0.012, hy: -0.012 });
          tween(
            BEAT * 0.8,
            (t) => arc(t * t * t, 0),
            () => {
              arc(1, 0);
              impact(hit, lp);
              cb && cb();
              slow = 0.05;
              slowT = calm ? 0 : 0.09;
              after(BEAT * (W0 == 2 ? 2.6 : 1.6), () => {
                rest();
                tween(
                  BEAT * 3.6,
                  (t) => {
                    const e = ios(t);
                    W0 == 2 ? arc(1 - e, e) : arc(1 - e, e * e);
                  },
                  () => {
                    fistM.visible = hammer.visible = thunder.visible = false;
                  },
                );
                if (!quiet)
                  after(BEAT * 3.4, () => {
                    if (B.pain > 0 || B.roar > 4) return;
                    B.roar = 0;
                    B.amp = 0;
                    face();
                    emit('laugh', { x: 0 });
                    for (let i = 0; i < 4; i++)
                      after(i * 0.18, () => {
                        kick('hy', 0.014);
                        kick('y', 0.07);
                      });
                  });
              });
            },
          );
        });
      },
    );
  };
  let kbKick = 0,
    kbv = 0;
  const impact = (hit, lp) => {
    burst(hit.clone().add(V(0, 0.35, 0.5)), 1.05);
    ring(hit.clone().add(V(0, 0.1, 0)), 5.5, 1);
    rocks(hit, 9, 0.95, 0.55);
    crater(lp);
    gore(hit.clone().add(V(0, 0.5, 0.3)), [16, 18, 12][B.w], 1.05);
    emit('strike', { x: lp.x });
    emit('shat', { x: lp.x });
    if (B.w == 0) {
      sparks(hit.clone().add(V(0, 0.3, 1)), 70, 11);
    }
    if (B.w == 2) {
      const a = thunder.position;
      for (let i = 0; i < 4; i++)
        bolt(
          a.clone().add(V(rnd(-1, 1), -0.5, 0.3)),
          hit.clone().add(V((i - 1.5) * 0.7, 0, rnd(-0.5, 0.5))),
          i % 2 ? 1.5 : 2.2,
          0.2,
        );
      for (let i = 0; i < 11; i++)
        after(0.12 + i * 0.07, () => {
          const p = () => {
              const k = keys[(R() * (keys.length - 2)) | 0];
              return k.o.getWorldPosition(V()).add(V(0, 0.35, 0));
            },
            a = p(),
            b = p();
          if (a.distanceTo(b) < 4.5) bolt(a, b, 0.55, 0.08);
        });
    }
    kick('y', -0.08);
    keys.forEach((k) => {
      const d = Math.hypot(k.x * keyGroup.scale.x - lp.x, k.z - lp.z);
      if (k.act) {
        k.v = 5;
        return;
      }
      if (d < 1.15) breakKey(k, 1);
      else if (d < 1.95) breakKey(k, 0);
      else
        after((d - 1.9) * 0.045, () => {
          k.v = Math.max(3.6, 11.5 - d * 1.15);
        });
    });
    rail.forEach((r, i) => {
      if (r.cap && !r.lock) {
        const o = r.cap;
        r.cap = null;
        const wp = o.getWorldPosition(V());
        kb.remove(o);
        spray(FR[i % 3], wp, [o.material, inner], kb.quaternion, 0.95);
        part(0, wp, V(0, 1, 0), 0.5, 1, 0.5, 0, 1);
      }
    });
    kbKick = 0.6;
  };
  // letters strike on the beat, each one opens a wound and knocks the head aside
  const SPOTS = [
    [176, 226],
    [324, 226],
    [218, 104],
    [288, 108],
    [163, 178],
    [338, 182],
    [250, 140],
    [196, 290],
    [304, 290],
    [250, 92],
  ];
  const hitBoss = (j, n, sd, l) => {
    const p = head.localToWorld(V(l.x, l.y, 0.02));
    p.z += 0.35;
    const big = j == n - 1 ? 1.35 : 1,
      o = sheet(B.w, 1, (n > 6 ? 0.19 : 0.24) * big);
    o.position.set(l.x, l.y, 0.004 + j * 0.0005);
    o.renderOrder = 6.5;
    o.material = woundMat(B.w);
    o.material.uniforms.O = { value: new THREE.Vector2(l.x, l.y) };
    const wr = (o.material.uniforms.R = { value: V(Math.cos(o.rotation.z), Math.sin(o.rotation.z), 1) });
    o.userData.l = l;
    head.add(o);
    wounds.push(o);
    tween(0.12, (t) => {
      o.scale.setScalar(1.5 - 0.5 * t);
      wr.value.z = 1.5 - 0.5 * t;
    });
    B.pain = 0.3;
    face();
    emit('hit', { x: p.x, n: j, big });
    emit('hurt', { x: p.x, n: j });
    part(3, p, V(0, 0, 0), 1.9 * big * (calm ? 0.5 : 1), 2, 0.14, 0, 0);
    for (let i = 0; i < 9 * q; i++) {
      const a = (i / 9) * 6.283 + rnd(-0.2, 0.2);
      part(2, p, V(Math.cos(a) * 15, Math.sin(a) * 15, 2), 0.2 * big, 0, 0.17, 0, 5);
    }
    burst(p, 0.24 * big, 1);
    gore(p, (5 + j) * big, 0.85, V(sd * 4.5, 1.5, 2.5));
    if (B.w == 2) bolt(p.clone().add(dirv(1.6)), p, 0.8, 0.1);
    bu.heat.value = Math.min(1.4, j * 0.18);
    kick('hr', sd * 0.15 * big);
    kick('hx', -sd * 0.022 * big);
    kick('hy', -0.012);
    kick('rz', sd * 0.028 * big);
    kick('y', -0.12 * big);
    tween(0.09, (t) => {
      bu.hit.value = 0.4 * (1 - t);
    });
    if (!calm) {
      slow = 0.05;
      slowT = 0.045 * big;
      shake = Math.max(shake, 0.13 * big);
    }
  };
  const launch = (done, final) => {
    const caps = rail.map((r, i) => ({ o: r.cap, i })).filter((c) => c.o),
      n = caps.length;
    rail.forEach((r) => {
      r.cap = null;
      r.lock = 0;
    });
    rest();
    B.roar = 9;
    B.amp = 0.3;
    face();
    caps.forEach((c, j) =>
      after(j * BEAT, () => {
        const o = c.o,
          S0 = SPOTS[j % SPOTS.length],
          l = V((S0[0] - 250) / 500 + rnd(-0.01, 0.01), (500 - S0[1]) / 500 - NECK, 0),
          sd = l.x < 0 ? -1 : 1,
          a = o.getWorldPosition(V()),
          b = head.localToWorld(l.clone()),
          m = V(a.x * 0.5 + sd * 3.4, b.y + 1.4, a.z + 2),
          q0 = o.getWorldQuaternion(new THREE.Quaternion());
        kb.remove(o);
        sc.add(o);
        emit('throw', { x: a.x });
        tween(
          calm ? 0.05 : BEAT * 2.4,
          (t) => {
            const s = t * t;
            if (t > 0.8) head.localToWorld(b.copy(l));
            o.position
              .set(0, 0, 0)
              .addScaledVector(a, (1 - s) ** 2)
              .addScaledVector(m, 2 * s * (1 - s))
              .addScaledVector(b, s * s);
            o.quaternion.copy(q0);
            o.rotateX(-s * Math.PI * 2);
            part(0, o.position, dirv(0.4), 0.42, -0.3, 0.32, 0, 1);
            part(2, o.position, dirv(2), 0.1, 0, 0.3, 6, 1);
          },
          () => {
            sc.remove(o);
            spray(FR[j % 3].slice(0, 7), b.clone().add(V(0, 0, 0.4)), [o.material, inner], null, 0.8);
            hitBoss(j, n, sd, l);
          },
        );
      }),
    );
    const end = (caps.length + 4) * BEAT;
    if (!final) {
      after(end, () => {
        B.pain = 0;
        B.amp = 0;
        roar(1.1);
        rest();
        tween(0.8, (t) => {
          bu.heat.value *= 1 - t * 0.3;
        });
      });
      after(end + 1.1, done);
      return;
    }
    after(end, () => {
      emit('wind', { x: 0 });
      B.pain = 9;
      face();
      pose({ y: 0.3, hr: 0, hy: 0.02 });
      tween(BEAT * 4, (t) => {
        bu.heat.value = 1.6 + t * 3;
        bu.hit.value = t * t * 0.5;
        B.amp = 0.5 + t * 1.8;
        if (R() < 0.5) part(0, V(rnd(-2.6, 2.6), rnd(1, 5), -3), dirv(2, 0.6), 0.5, 0.6, 0.5, -2, 1);
      });
    });
    after(end + BEAT * 4, () => {
      emit('die', { x: 0 });
      gore(V(0, 3, -2.6), 26, 1.35);
      boss.visible = false;
      shat.visible = true;
      bu.heat.value = 0.8;
      bu.hit.value = 0;
      const c = V(0, 3.2, -3);
      slow = 0.22;
      slowT = calm ? 0 : 0.42;
      burst(c, 2.3);
      for (let i = 0; i < 6; i++)
        after((i + 1) * BEAT * 0.6, () =>
          burst(c.clone().add(V((i % 2 ? 1 : -1) * rnd(1, 3.2), rnd(-1.6, 2.4), rnd(0, 1))), rnd(0.7, 1.15), 1),
        );
      rocks(c, 34, 1.25, 1);
      ring(c, 10);
      keys.forEach((k) =>
        after(Math.hypot(k.x, k.z + 2) * 0.045, () => {
          k.v = 8;
        }),
      );
      kbKick = 0.7;
      tween(
        calm ? 0.3 : 1.7,
        (t) => {
          bu.ex.value = t * 1.75;
        },
        () => {
          shat.visible = false;
        },
      );
    });
    after(end + 2.2, done);
  };
  const hurl = (done) => {
    smash(null, 1);
    after(BEAT * 5, () => {
      emit('shat', { x: -3 });
      after(0.3, () => emit('shat', { x: 3 }));
      after(0.15, () => emit('hit', { x: -2, n: 0, big: 1 }));
      after(0.45, () => emit('hit', { x: 2, n: 1, big: 1 }));
      keys.forEach((k) => !k.act && after(Math.abs(k.x) * 0.07 + R() * 0.05, () => breakKey(k, R() < 0.7)));
      for (let i = 0; i < 5; i++)
        after((i + 1) * BEAT, () =>
          burst(kb.localToWorld(V((i % 2 ? 1 : -1) * (i + 0.5) * 0.95, 0.6, rnd(-1, 1.5))), rnd(0.7, 1.1), 1),
        );
    });
    after(2.3, done);
  };

  // ---------- camera and loop
  let px = 0,
    py = 0,
    cx = 0,
    cy = 0,
    pw = 0,
    ph = 0,
    port = 0,
    dist = 30,
    pitch = 0.44;
  const sign = document.getElementById('sign');
  let sb = 0;
  const size = () => {
    const w = cv.clientWidth,
      h = cv.clientHeight,
      b = w / h < 1.05 ? sign.getBoundingClientRect().bottom : 0;
    if (!w || (w == pw && h == ph && Math.abs(b - sb) < 3)) return;
    sb = b;
    pw = w;
    ph = h;
    port = w / h < 1.05;
    pitch = port ? 0.74 : 0.44;
    gl.setPixelRatio(Math.max(0.75, Math.min(devicePixelRatio, w * h > 1.3e6 ? 1.5 : 2) * quality));
    gl.setSize(w, h, false);
    cam.aspect = w / h;
    const th = Math.tan((cam.fov * Math.PI) / 360);
    dist = Math.max((port ? 11.9 : 12.3) / (2 * th * cam.aspect) + 3.6, port ? 0 : 12.3 / (2 * th)); // upright screens: step the camera back until the monster's face clears the riddle sign
    for (let i = 0; i < 30; i++) {
      cam.clearViewOffset();
      place(0);
      const p = V(0, -2, 3.8).project(cam),
        sy = (0.5 - p.y / 2) * h;
      cam.setViewOffset(
        w,
        h,
        port ? 0 : -w * Math.min(0.15, Math.max(0, (w - h * 1.12) / w / 2)),
        sy - h * (port ? 0.975 : 0.985),
        w,
        h,
      );
      cam.updateProjectionMatrix();
      if (!port || (0.5 - V(0, -2.55 + BS * 1.24 * 0.9, -4.2).project(cam).y / 2) * h > b + 4) break;
      dist *= 1.03;
    }
  };
  const place = (s) => {
    cam.position.set(T.x + cx * 1.1, T.y + Math.sin(pitch) * dist + cy * 0.5, T.z + Math.cos(pitch) * dist);
    if (s) {
      cam.position.x += rnd(-s, s);
      cam.position.y += rnd(-s, s);
    }
    cam.lookAt(T);
    if (s) cam.rotation.z += rnd(-s, s) * 0.035;
    cam.updateMatrixWorld();
  };
  const step = (dt) => {
    now += dt;
    for (let i = jobs.length - 1; i >= 0; i--)
      if (jobs[i].t <= now) {
        const j = jobs.splice(i, 1)[0];
        j.f();
      }
    for (const o of tw.slice()) {
      o.t += dt;
      const t = Math.min(1, o.t / o.d);
      o.f(t);
      if (t >= 1) {
        tw.splice(tw.indexOf(o), 1);
        o.done && o.done();
      }
    }
    for (const k of keys) {
      const rest = k.down > 0 ? 0.04 : 0.3;
      k.down -= dt;
      if (k.y > 0.34 || k.v > 3) {
        k.v -= 58 * dt;
        k.y += k.v * dt;
        if (k.y <= 0.34 && k.v < 0) {
          k.y = 0.34;
          k.v = 0;
        }
      } else
        for (let i = 0; i < 4; i++) {
          k.v += (((rest - k.y) * 1500 - k.v * 74) * dt) / 4;
          k.y += (k.v * dt) / 4;
        }
      if (k.y < 0) {
        k.y = 0;
        k.v = 0;
      }
      k.o.position.y = k.y;
      k.o.rotation.z = Math.max(0, k.y - 0.34) * k.x * 0.06;
      k.o.rotation.x = Math.max(0, k.y - 0.34) * -0.18;
      if (k.frag) k.frag.position.y = Math.min(k.y, 0.9);
    }
    kbv += (-(kb.position.y + 0.55) * 330 - kbv * 33) * dt;
    if (kbKick) {
      kbv -= kbKick * 9;
      kbKick = 0;
    }
    kb.position.y += kbv * dt;
    kb.rotation.z = kbv * 0.006 * side;
    stepDeb(dt);
    stepP(dt);
    bu.t.value += dt;
    boom.intensity *= Math.exp(-9 * dt);
    if (B.roar > 0) {
      B.roar -= dt;
      if (B.roar <= 0) face();
    }
    if (B.pain > 0) {
      B.pain -= dt;
      if (B.pain <= 0) face();
    } else if (B.blink > 0) {
      B.blink -= dt;
      if (B.blink <= 0) face();
    } else if ((B.next -= dt) < 0) {
      B.next = rnd(1.6, 4.6);
      B.blink = 0.11;
      face();
    }
    for (const o of wounds) {
      o.material.uniforms.k.value = 0.95 + 0.3 * Math.sin(now * 11 + o.position.x * 40);
      if (calm || R() > dt * 13 || !boss.visible) continue;
      const p = head.localToWorld(o.position.clone());
      p.z += 0.2;
      if (B.w == 0) {
        if (R() < 0.5) part(1, p, V(rnd(-0.3, 0.3), rnd(0.8, 1.8), 0.2), 0.16, 0.7, 0.9, -0.5, 0.4);
        else sparks(p, 4, 4);
      } else if (B.w == 1) {
        part(0, p, V(rnd(-0.4, 0.4), rnd(-0.5, 0.6), 0.6), 0.17, -0.08, 0.6, 7, 0.3);
      } else if (R() < 0.45) bolt(p, p.clone().add(dirv(rnd(0.5, 1.1))), 0.5, 0.07);
      else part(1, p, dirv(0.7, 0.2), 0.18, 0.5, 0.7, -0.4, 0.6);
    }
    B.amp *= Math.exp(-(B.roar > 4 ? 0 : 1.7) * dt);
    B.nearS += (B.near - B.nearS) * Math.min(1, dt * 2);
    if (B.lookT > 0 && (B.lookT -= dt) <= 0) pose({ hx: 0, hr: 0 });
    for (const k in M) {
      const o = M[k];
      o.v += (o.w * o.w * (o.t - o.x) - 2 * o.w * o.v) * dt;
      o.x += o.v * dt;
    }
    const br = calm ? 0 : now * 1.745,
      s = BS * (port ? 1.24 : 1) * (1 + B.nearS * 0.13),
      tr = calm ? 0 : B.amp * Math.sin(now * 40);
    boss.scale.set(s, s, s);
    boss.position.set(0, -2.55 - B.rise * 8 + (port ? -0.1 : 0) + M.y.x + Math.sin(br) * 0.045, -4.2 + B.nearS * 0.5);
    boss.rotation.set(0.44 - pitch, 0, M.rz.x + Math.sin(br * 0.5) * 0.004);
    head.position.set(M.hx.x + cx * 0.006, NECK + M.hy.x + Math.sin(br - 0.7) * 0.004, 0.035);
    head.rotation.z = M.hr.x + tr * 0.011 + Math.sin(br * 0.5 - 0.5) * 0.008;
    shat.scale.copy(boss.scale);
    shat.position.copy(boss.position);
    shat.position.y += s / 2;
    shat.rotation.x = boss.rotation.x;
    const gl2 = 1 + 0.16 * Math.sin(br) + bu.heat.value * 0.5 + B.amp * 0.35;
    caseM.emissiveIntensity = gl2;
    wellM.emissiveIntensity = gl2 * [0, 0.6, 0.35][B.w];
    ember.intensity = boss.visible ? 30 * gl2 : 0;
    if (boss.visible && !calm && R() < dt * (B.w == 1 ? 16 : 7)) {
      const p = V(rnd(-3.4, 3.4), rnd(-0.2, 3), -3.4);
      if (B.w == 2 && R() < 0.25) bolt(V(rnd(-3, 3), rnd(1, 4.5), -3.3), V(rnd(-3, 3), rnd(0.5, 4.5), -3.1));
      else
        part(
          B.w == 1 || R() < 0.5 ? 2 : 1,
          p,
          V(rnd(-0.4, 0.4), rnd(0.7, 2), 0.3),
          B.w == 1 ? 0.06 : rnd(0.07, 0.3),
          0.1,
          rnd(1, 1.9),
          -0.5,
          0.3,
        );
    }
    if (B.w == 1 && boss.visible && !calm && R() < dt * 9)
      part(1, V(rnd(-4, 4), -0.4, -3.6), V(0, rnd(0.5, 1.3), 0), 0.5, 0.5, 1.6, 0, 0.3);
  };
  // quality drops a step when half a second of frames runs below 33 a second: first resolution, then shadows
  let quality = 1,
    late = 0;
  const pace = (ms) => {
    if (ms > 400) return;
    late = ms > 30 ? late + 1 : Math.max(0, late - 2);
    if (late < 16) return;
    late = 0;
    if (quality > 0.5) quality -= 0.25;
    else if (sun.castShadow) sun.castShadow = false;
    else return;
    pw = 0;
  };
  let last = 0;
  const loop = (t) => {
    requestAnimationFrame(loop);
    pace(t - last);
    let dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    size();
    if (slowT > 0) {
      slowT -= dt;
      dt *= slow;
    }
    for (let n = Math.ceil(dt / 0.02) || 1, i = 0; i < n; i++) step(dt / n);
    cx += (px - cx) * 0.06;
    cy += (py - cy) * 0.06;
    shake *= Math.exp(-5.5 * dt);
    place(shake > 0.004 ? shake : 0);
    gl.render(sc, cam);
    calm || drift();
  };
  const ray = new THREE.Raycaster(),
    hitKey = (e) => {
      const r = cv.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
        cam,
      );
      const g = new THREE.Plane(up.clone().applyQuaternion(kb.quaternion), 0);
      g.setFromNormalAndCoplanarPoint(g.normal, kb.localToWorld(V(0, 0.5, 0)));
      const p = ray.ray.intersectPlane(g, V());
      if (!p) return;
      kb.worldToLocal(p);
      const x = p.x / keyGroup.scale.x;
      return keys.find((k) => Math.abs(k.x - x) < k.w * 0.515 && Math.abs(k.z - p.z) < 0.515);
    };
  addEventListener('pointermove', (e) => {
    px = (e.clientX / innerWidth) * 2 - 1;
    py = 1 - (e.clientY / innerHeight) * 2;
    cv.style.cursor = e.target == cv && hitKey(e) ? 'pointer' : '';
  });
  // drift the painted set against the 3D scene: far layer a little, near layer more
  const far = document.getElementById('far'),
    nearL = document.getElementById('near');
  const drift = () => {
    const j = shake > 0.01 ? shake * 9 : 0,
      x = rnd(-j, j),
      y = rnd(-j, j);
    far.style.transform = `translate3d(${(-cx * 9 + x).toFixed(1)}px,${(cy * 5 + y).toFixed(1)}px,0)`;
    nearL.style.transform = `translate3d(${(-cx * 24 + x * 2).toFixed(1)}px,${(cy * 11 + y * 2).toFixed(1)}px,0)`;
  };
  return {
    prepare,
    calm,
    mouth() {
      size();
      const s = BS * (port ? 1.24 : 1),
        p = V(s * 0.235, -2.55 + s * 0.56, -4).project(cam);
      return { x: (p.x / 2 + 0.5) * cv.clientWidth + 16, y: (0.5 - p.y / 2) * cv.clientHeight };
    },
    set onEvent(f) {
      emit = f;
    },
    setWorld,
    start() {
      requestAnimationFrame(loop);
    },
    setKeys,
    setRail,
    setBoss,
    press,
    fly,
    drop,
    smash,
    launch,
    hurl,
    heal,
    after,
    hitKey,
    roar,
    near(v) {
      B.near = v;
    },
    look(c) {
      const k = keys.find((k) => k.c == c);
      if (k) {
        pose({ hx: k.x * 0.0035, hr: -k.x * 0.008 });
        B.lookT = 0.6;
      }
    },
    lock(i) {
      rail[i].lock = 1;
    },
    act(a) {
      const k = keys.find((k) => k.act == a);
      if (k) {
        emit('key', { x: k.x });
        k.v = -9;
        k.down = 0.08;
      }
    },
    reset() {
      jobs.length = 0;
      tw.length = 0;
      slowT = 0;
      shake = 0;
      bu.heat.value = bu.hit.value = 0;
      rest();
      B.lookT = 0;
      fistM.visible = hammer.visible = thunder.visible = false;
      craters.forEach((o) => kb.remove(o));
      craters.length = 0;
      B.pain = 0;
      shat.visible = false;
    },
  };
})();
