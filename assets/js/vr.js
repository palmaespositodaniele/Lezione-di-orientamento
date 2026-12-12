/* Realtà virtuale (WebXR) e puntamento comune a mouse e controller.
   - Il rig porta la camera: nel visore è il punto dove stanno i piedi; si mette su una nave, un pontile o in cielo con VR.posto().
   - Levetta sinistra: si cammina verso dove si guarda; levetta destra di lato: rotazione a scatti di 30°;
     levetta destra avanti/indietro a mani libere: si sale o si scende (da −1 a +2 m).
   - Grilletto: si preme quello che il raggio tocca (pannello di bordo, stelle, compartimenti, ruota del timone).
   - Prese: grilletto, pulsante laterale o pizzico (mani senza controller) prendono gli oggetti vicini alla mano; si portano e si lasciano.
   - index.html#vr apre la «VR simulata» sullo schermo: trascina per guardarti intorno, WASD per camminare, Q/E per girare, R/F per salire e scendere. */
const VR = (() => {
  const { renderer, scena, camera, rig } = Mondo;
  const ALTEZZA_PROVA = 1.65;

  /* ---------- dissolvenza: una sfera nera intorno agli occhi ---------- */
  const velo = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }));
  velo.renderOrder = 10000; velo.visible = false; camera.add(velo);
  function dissolvi(a, durata) {
    const a0 = velo.material.opacity; velo.visible = true;
    return Mondo.anima(durata || 0.5, (k) => { velo.material.opacity = a0 + (a - a0) * k; velo.visible = velo.material.opacity > 0.001; });
  }

  /* ---------- posto: dove sta chi guarda ---------- */
  let area = null; // rettangolo calpestabile nel sistema del genitore {x0,x1,z0,z1}
  // Salire e scendere (levetta destra avanti/indietro, a mani libere): quanto si è più in alto o più in basso del posto.
  // Resta da una tappa all'altra, così chi è seduto o più basso si regola una volta sola
  const QUOTA = { min: -1, max: 2 };
  let quota = 0;
  function posto(genitore, pos, yaw, nuovaArea) {
    (genitore || scena).add(rig);
    rig.position.set(pos[0], pos[1] + quota, pos[2]); rig.rotation.set(0, yaw || 0, 0);
    area = nuovaArea || null;
    if (Mondo.modo === 'prova') { camera.position.set(0, ALTEZZA_PROVA, 0); guardo.yaw = 0; guardo.pitch = 0; applicaGuardo(); }
    pannello.ricentra = true;
  }
  async function vai(genitore, pos, yaw, nuovaArea) { await dissolvi(1, 0.45); posto(genitore, pos, yaw, nuovaArea); await dissolvi(0, 0.6); }

  /* ---------- bersagli: oggetti che reagiscono al raggio ---------- */
  const bersagli = new Set();
  function bersaglio(obj, h, presa) { const b = { obj, h, presa }; bersagli.add(b); return () => bersagli.delete(b); }
  const ray = new THREE.Raycaster();
  function visibile(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  function colpisci(origine, dir) {
    ray.set(origine, dir); ray.far = 20000;
    let meglio = null;
    for (const b of bersagli) {
      if (!visibile(b.obj)) continue;
      const hs = ray.intersectObject(b.obj, true);
      if (hs.length && (!meglio || hs[0].distance < meglio.distance)) meglio = { ...hs[0], b };
    }
    return meglio;
  }
  let suVuoto = null; // chi riceve un clic che non tocca niente (per esempio le stelle)

  /* ---------- sorgenti: due controller e il mouse ---------- */
  const fonti = [];
  const geoR = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
  const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
  function manopola() {
    const g = new THREE.Group();
    const m = new THREE.MeshLambertMaterial({ color: '#13315c' });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.11, 12), m); c.rotation.x = Math.PI / 2 - 0.5; c.position.set(0, -0.02, 0.04); g.add(c);
    const a = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 8, 24), new THREE.MeshBasicMaterial({ color: '#E3C878' })); a.position.set(0, 0.01, -0.02); a.rotation.x = 0.6; g.add(a);
    return g;
  }
  for (let i = 0; i < 2; i++) {
    const ctrl = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i);
    rig.add(ctrl); rig.add(grip); grip.add(manopola());
    const raggio = new THREE.Line(geoR, new THREE.LineBasicMaterial({ color: '#E3C878', transparent: true, opacity: 0.85, depthWrite: false }));
    raggio.scale.z = 3; ctrl.add(raggio);
    const punto = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false }));
    punto.renderOrder = 9998; punto.visible = false; scena.add(punto);
    // con le mani (senza controller) si vede un pallino d'oro al posto della manopola
    const dito = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), new THREE.MeshBasicMaterial({ color: '#E3C878' })); dito.visible = false; ctrl.add(dito);
    const f = { tipo: 'vr', ctrl, grip, raggio, punto, dito, attivo: false, mano: '', gamepad: null, presa: null, giraPronto: true, conGrip: false, mani: false, tiene: null, vicina: null,
      raggioMondo() { ctrl.getWorldPosition(_o); ctrl.getWorldQuaternion(_q); _d.set(0, 0, -1).applyQuaternion(_q); return { origine: _o.clone(), dir: _d.clone() }; } };
    ctrl.addEventListener('connected', (e) => {
      f.attivo = true; f.mano = e.data.handedness || ''; f.gamepad = e.data.gamepad || null;
      // 'tracked-pointer' è un controller (o una mano); 'screen' è il dito sullo schermo del telefono
      f.puntatore = e.data.targetRayMode || '';
      f.mani = !!e.data.hand; f.conGrip = !!e.data.gripSpace;
      grip.children[0].visible = !f.mani; dito.visible = f.mani;
    });
    ctrl.addEventListener('disconnected', () => { molla(f); f.attivo = false; f.gamepad = null; });
    ctrl.addEventListener('selectstart', () => premi(f));
    ctrl.addEventListener('selectend', () => lascia(f));
    ctrl.addEventListener('squeezestart', () => { if (!afferra(f, true) && onStringi) onStringi(f); });
    ctrl.addEventListener('squeezeend', () => { if (f.tiene && f.tiene.daStringi) molla(f); });
    fonti.push(f);
  }
  let onStringi = null;

  const mouse = { tipo: 'mouse', presa: null, tiene: null, x: 0, y: 0, attivo: true,
    raggioMondo() {
      const v = new THREE.Vector2(mouse.x / innerWidth * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
      ray.setFromCamera(v, camera); return { origine: ray.ray.origin.clone(), dir: ray.ray.direction.clone() };
    } };

  function premi(f) {
    // col foglio dei comandi aperto, un clic fuori dal foglio lo chiude e basta
    if (guida.aperta && !schermo) {
      const r = f.raggioMondo(), h = colpisci(r.origine, r.dir);
      if (!h || h.b.obj !== guida.m) { guida.chiudi(); return true; }
    }
    if (afferra(f, false)) return true;
    const r = f.raggioMondo(), h = colpisci(r.origine, r.dir);
    if (h) { f.presa = h.b; h.b.h.premi?.(h, f); return true; }
    if (suVuoto) suVuoto(r.origine, r.dir, f);
    return false;
  }
  function lascia(f) { const b = f.presa; f.presa = null; if (b) b.h.lascia?.(f); }

  /* ---------- prese: oggetti da afferrare e portare con le mani ----------
     Si prende da vicino (la mano tocca l'oggetto) o da lontano col raggio, con il grilletto, il pulsante laterale o il pizzico.
     h: { raggio, vicinoA(pos) → distanza, puo(f), prendi(f, mano), muovi(M, f, mano), lascia(f), evidenzia(si), levetta(ax, ay, dt, f) }
     M è la matrice del mondo che l'oggetto avrebbe se seguisse la mano; senza muovi() l'oggetto la segue davvero. */
  const prese = new Set();
  const _M = new THREE.Matrix4(), _uno = new THREE.Vector3(1, 1, 1), _pm = new THREE.Vector3(), _qm = new THREE.Quaternion(), _sm = new THREE.Vector3();
  function afferrabile(obj, h) {
    const p = { obj, h, tenuta: null };
    prese.add(p);
    const togli = bersaglio(obj, { premi: (hit, f) => { if (!f.tiene) prendi(p, f, hit.distance, false); }, lascia: (f) => molla(f) }, p);
    const via = () => { if (p.tenuta) molla(p.tenuta); prese.delete(p); togli(); if (p.evid) p.h.evidenzia?.(false); };
    via.presa = p; return via;
  }
  function posa(f, dist) { // matrice del mondo della mano (o del punto sul raggio a quella distanza)
    if (f.tipo === 'mouse') {
      const r = f.raggioMondo(); camera.getWorldQuaternion(_qm);
      return new THREE.Matrix4().compose(r.origine.addScaledVector(r.dir, dist || 1), _qm, _uno);
    }
    if (dist == null) { const s = f.conGrip ? f.grip : f.ctrl; s.updateWorldMatrix(true, false); return s.matrixWorld.clone(); }
    f.ctrl.updateWorldMatrix(true, false);
    return f.ctrl.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -dist));
  }
  function piuVicina(f) {
    const pos = new THREE.Vector3().setFromMatrixPosition(posa(f, null));
    let meglio = null, dm = Infinity;
    for (const p of prese) {
      if (p.tenuta || !visibile(p.obj) || (p.h.puo && !p.h.puo(f))) continue;
      const d = p.h.vicinoA ? p.h.vicinoA(pos) : pos.distanceTo(p.obj.getWorldPosition(_pm)) - (p.h.raggio ?? 0.15);
      if (d <= 0.04 && d < dm) { dm = d; meglio = p; }
    }
    return meglio;
  }
  function afferra(f, daStringi) { // da vicino; col pulsante laterale anche col raggio
    if (f.tiene || f.tipo !== 'vr') return false;
    const p = piuVicina(f);
    if (p) { prendi(p, f, null, daStringi); if (!daStringi) f.presa = { h: { lascia: () => molla(f) } }; return true; }
    if (!daStringi) return false;
    const r = f.raggioMondo(), h = colpisci(r.origine, r.dir);
    if (h && h.b.presa && !h.b.presa.tenuta) { prendi(h.b.presa, f, h.distance, true); return true; }
    // il pannello di bordo: stringendo il tasto laterale mentre lo si punta, si prende tutto il pannello
    if (h && h.b.obj === pannello.obj && pannello.presa && !pannello.presa.tenuta) { prendi(pannello.presa, f, h.distance, true); return true; }
    return false;
  }
  /* Nel visore l'oggetto preso segue lo spostamento della mano e gira su sé stesso col polso:
     girando la mano non descrive un arco attorno alla mano, quindi non si avvicina e non si allontana.
     Preso da lontano col raggio, lo spostamento della mano conta di più (fino a 3 volte), per arrivare lontano.
     La levetta destra, avanti e indietro, lo allontana o lo avvicina.
     I conti si fanno nel sistema del rig (dove sta chi guarda), non del mondo: il rig viaggia con la nave
     (e cammina con la levetta), e nel mondo quello spostamento, moltiplicato per la presa da lontano,
     faceva scappare l'oggetto sempre più lontano mentre lo si teneva */
  const _ph = new THREE.Vector3(), _qh = new THREE.Quaternion(), _sh = new THREE.Vector3(), _rigInv = new THREE.Matrix4();
  function nelRig(M) { rig.updateWorldMatrix(true, false); return _rigInv.copy(rig.matrixWorld).invert().multiply(M); }
  function prendi(p, f, dist, daStringi) {
    if (p.h.puo && !p.h.puo(f)) return;
    if (p.tenuta) molla(p.tenuta); // passa da una mano all'altra
    const mano = posa(f, dist);
    p.obj.updateWorldMatrix(true, false);
    f.tiene = { p, dist, daStringi, offset: mano.clone().invert().multiply(p.obj.matrixWorld) };
    if (f.tipo === 'vr') {
      nelRig(posa(f, null)).decompose(_ph, _qh, _sh);
      const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3();
      nelRig(p.obj.matrixWorld.clone()).decompose(p0, q0, s0);
      const d = p0.clone().sub(_ph);
      f.tiene.libero = { h0: _ph.clone(), d, k: dist == null ? 1 : Math.min(3, Math.max(1, d.length() / 0.5)), qOff: _qh.clone().invert().multiply(q0), s0 };
    }
    p.tenuta = f;
    p.h.prendi?.(f, mano);
    vibra(f, 0.6, 40);
  }
  function molla(f) {
    const t = f && f.tiene; if (!t) return;
    f.tiene = null; t.p.tenuta = null;
    t.p.h.lascia?.(f); vibra(f, 0.3, 25);
  }
  function porta(f) { // ogni fotogramma: l'oggetto segue la mano
    const t = f.tiene, mano = posa(f, t.dist);
    if (t.libero) {
      const L = t.libero;
      nelRig(posa(f, null)).decompose(_ph, _qh, _sh);
      _pm.copy(_ph).sub(L.h0).multiplyScalar(L.k).add(L.h0).add(L.d);
      _qm.multiplyQuaternions(_qh, L.qOff);
      _M.compose(_pm, _qm, L.s0).premultiply(rig.matrixWorld); // dal rig al mondo
    } else _M.multiplyMatrices(mano, t.offset);
    if (t.p.h.muovi) { t.p.h.muovi(_M, f, mano); return; }
    const o = t.p.obj; o.parent.updateWorldMatrix(true, false);
    const loc = o.parent.matrixWorld.clone().invert().multiply(_M);
    loc.decompose(o.position, o.quaternion, _sm);
  }
  function vibra(f, forza, ms) { try { f.gamepad?.hapticActuators?.[0]?.pulse?.(forza, ms); } catch (e) { /* niente vibrazione */ } }

  /* ---------- mouse: su schermo i bersagli 3D funzionano lo stesso ---------- */
  const tela = renderer.domElement;
  let trascinoVista = null;
  tela.addEventListener('pointerdown', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (renderer.xr.isPresenting) return;
    const preso = premi(mouse);
    if (!preso && Mondo.modo === 'prova') { trascinoVista = { x: e.clientX, y: e.clientY, yaw: guardo.yaw, pitch: guardo.pitch }; tela.setPointerCapture(e.pointerId); }
  });
  tela.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (trascinoVista) {
      guardo.yaw = trascinoVista.yaw + (e.clientX - trascinoVista.x) * 0.005;
      guardo.pitch = Math.max(-1.4, Math.min(1.4, trascinoVista.pitch + (e.clientY - trascinoVista.y) * 0.005));
      applicaGuardo();
    }
  });
  const fine = () => { trascinoVista = null; lascia(mouse); };
  tela.addEventListener('pointerup', fine); tela.addEventListener('pointercancel', fine);
  // con la rotellina l'oggetto preso col mouse si avvicina o si allontana
  tela.addEventListener('wheel', (e) => { const t = mouse.tiene; if (!t) return; e.preventDefault(); t.dist = Math.max(0.25, Math.min(6, t.dist * (1 + e.deltaY * 0.001))); }, { passive: false });

  /* ---------- VR simulata: la testa si gira col mouse ---------- */
  const guardo = { yaw: 0, pitch: 0 };
  function applicaGuardo() { camera.rotation.set(guardo.pitch, guardo.yaw, 0, 'YXZ'); }
  const tasti = {};
  addEventListener('keydown', (e) => { tasti[e.code] = true; if (Mondo.modo === 'prova' && (e.code === 'KeyQ' || e.code === 'KeyE')) gira(e.code === 'KeyQ' ? 1 : -1); });
  addEventListener('keyup', (e) => { tasti[e.code] = false; });

  /* ---------- locomozione ---------- */
  const _t = new THREE.Vector3(), _p = new THREE.Vector3();
  function testaNelGenitore() { // posizione degli occhi nel sistema del genitore del rig
    const o = Mondo.occhio().clone();
    return rig.parent.worldToLocal(o);
  }
  function direzioneSguardo() { // avanti e destra, orizzontali, nel sistema del genitore
    const q = Mondo.sguardo().clone(); // nel mondo, anche nel visore (vedi Mondo.sguardo)
    const pq = rig.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    const av = new THREE.Vector3(0, 0, -1).applyQuaternion(q).applyQuaternion(pq); av.y = 0;
    if (av.lengthSq() < 1e-6) av.set(0, 0, -1); av.normalize();
    return { av, de: new THREE.Vector3(-av.z, 0, av.x) };
  }
  // passo morbido: la velocità sale e scende in fretta ma senza strappi
  const passo = { a: 0, d: 0 };
  function cammina(avanti, destra, dt) {
    const k = Math.min(1, dt * 10);
    passo.a += (avanti - passo.a) * k; passo.d += (destra - passo.d) * k;
    if (Math.abs(passo.a) < 0.01 && !avanti) passo.a = 0;
    if (Math.abs(passo.d) < 0.01 && !destra) passo.d = 0;
    if (!area || (!passo.a && !passo.d)) return;
    const { av, de } = direzioneSguardo();
    const v = 2.4 * dt;
    rig.position.addScaledVector(av, passo.a * v).addScaledVector(de, passo.d * v);
    rig.position.x = Math.min(area.x1, Math.max(area.x0, rig.position.x));
    rig.position.z = Math.min(area.z1, Math.max(area.z0, rig.position.z));
  }
  function sali(verso, dt) { // verso: +1 su, −1 giù; 0,8 m/s a levetta piena
    const n = Math.max(QUOTA.min, Math.min(QUOTA.max, quota + verso * 0.8 * dt));
    rig.position.y += n - quota; quota = n;
  }
  function gira(segno) { // rotazione a scatti attorno alla testa
    const a = segno * Math.PI / 6, p = testaNelGenitore();
    _t.copy(rig.position).sub(p).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    rig.position.copy(p).add(_t); rig.position.y = rig.position.y; rig.rotation.y += a;
  }

  /* ---------- pannello di bordo: segue lo sguardo con calma ---------- */
  // Resta fermo finché lo sguardo non se ne allontana di poco più di 20°; poi torna davanti, deciso ma
  // senza scatti. Col tasto A (o X) torna davanti subito.
  // Si può anche prendere e spostare (maniglia d'oro sotto, tasto laterale puntandolo, o grilletto su un
  // punto senza tasti): lasciato, resta lì (gira solo per guardarti) finché non premi A/X o cambia tappa.
  // pannello.fermo (lo decide la tappa): dopo ogni ritorno davanti resta lì e non insegue lo sguardo
  // (nel carico, girandosi verso i container, il pannello ci finiva davanti)
  const pannello = { obj: null, ricentra: true, dist: 0.85, sotto: 0.28, lato: 0, fisso: false, fermo: false, tenuto: false, presa: null };
  const _asseY = new THREE.Vector3(0, 1, 0);
  function creaManiglia(o) {
    const h = o.geometry.parameters.height, giu = h / 2 + 0.035;
    const mat = new THREE.MeshBasicMaterial({ color: '#C9A227', depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.012), mat);
    m.position.set(0, -giu, 0); m.renderOrder = 9501; o.add(m);
    const _w = new THREE.Vector3(), _s = new THREE.Vector3();
    const via = afferrabile(m, {
      raggio: 0.07,
      prendi() { pannello.tenuto = true; pannello.fisso = true; },
      lascia() { pannello.tenuto = false; },
      // si sposta tutto il pannello (la maniglia gli sta sotto); l'orientamento lo dà segui(): guarda sempre la testa
      muovi(M) { _w.setFromMatrixPosition(M); rig.worldToLocal(_w); o.position.copy(_w).sub(_s.set(0, -giu, 0).applyQuaternion(o.quaternion)); },
      evidenzia(si) { mat.color.set(si ? '#FFE48A' : '#C9A227'); },
    });
    pannello.presa = via.presa;
  }
  // presa col grilletto su un punto del pannello senza tasti (lo chiama ui.js)
  function prendiPannello(f, dist) { if (pannello.presa && !f.tiene && !pannello.presa.tenuta) prendi(pannello.presa, f, dist, false); }
  function segui(dt) {
    const o = pannello.obj; if (!o) return;
    if (!pannello.presa) creaManiglia(o);
    if (!o.visible) return;
    if (o.parent !== rig) { rig.add(o); pannello.ricentra = true; }
    // testa nel sistema del rig
    const q = camera.quaternion, p = camera.position;
    if (pannello.tenuto) pannello.ricentra = false;
    if (pannello.ricentra) pannello.fisso = false;
    if (pannello.fisso) { o.lookAt(rig.localToWorld(p.clone())); return; }
    const av = new THREE.Vector3(0, 0, -1).applyQuaternion(q); av.y = 0;
    const dritto = av.length() > 0.4; // guardando quasi dritto in alto o in basso la direzione orizzontale non è affidabile
    if (av.lengthSq() < 1e-6) av.set(0, 0, -1); av.normalize();
    if (pannello.lato) av.applyAxisAngle(_asseY, pannello.lato); // pannello spostato di lato (positivo = a sinistra)
    // altezza: sempre un po' sotto gli occhi (non sale e non scende con lo sguardo: coprirebbe
    // il cielo del sestante e delle stelle, o la bussola guardata dall'alto)
    const dove = p.clone().addScaledVector(av, pannello.dist); dove.y = p.y - pannello.sotto;
    const attuale = o.position.clone().sub(p); attuale.y = 0; if (attuale.lengthSq() < 1e-6) attuale.copy(av); attuale.normalize();
    const scarto = Math.acos(Math.max(-1, Math.min(1, attuale.dot(av))));
    const subito = pannello.ricentra; pannello.ricentra = false;
    if (subito || (dritto && scarto > 0.38) || o.position.distanceTo(p) > 1.6) pannello.inViaggio = true;
    if (subito) { o.position.copy(dove); if (pannello.fermo) { pannello.fisso = true; o.lookAt(rig.localToWorld(p.clone())); return; } }
    else if (pannello.inViaggio && dritto) {
      o.position.lerp(dove, Math.min(1, dt * 5));
      if (o.position.distanceTo(dove) < 0.03) pannello.inViaggio = false;
    } else o.position.y += (dove.y - o.position.y) * Math.min(1, dt * 2);
    o.lookAt(rig.localToWorld(p.clone()));
  }
  // tasto A o X (indice 4 del gamepad xr-standard), o pressione della levetta (indice 3): pannello davanti
  function tastoRichiamo(f) {
    const b = f.gamepad && f.gamepad.buttons; if (!b) return;
    const giu = !!((b[4] && b[4].pressed) || (b[3] && b[3].pressed));
    if (giu && !f.richiamo) { pannello.ricentra = true; vibra(f, 0.2, 40); }
    f.richiamo = giu;
  }

  /* ---------- scritte nello spazio: etichette, cartelli, avvisi ---------- */
  function tela2d(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function spriteTesto(righe, opz) {
    // righe: [{ testo, size, font, colore }]
    const o = Object.assign({ larg: 1024, pad: 24, fondo: null }, opz);
    let c = tela2d(o.larg, 64), x = c.getContext('2d');
    // la tela si allarga se una riga non ci sta (altrimenti la scritta verrebbe tagliata)
    let largo = 0;
    for (const r of righe) { x.font = `${r.peso || 700} ${r.size}px ${r.font || 'Bitter, Georgia, serif'}`; largo = Math.max(largo, x.measureText(r.testo).width); }
    if (largo + 2 * o.pad + 20 > o.larg) { c = tela2d(Math.min(2048, Math.ceil(largo + 2 * o.pad + 20)), 64); x = c.getContext('2d'); }
    let h = o.pad; for (const r of righe) h += r.size * 1.2; h += o.pad;
    c.height = Math.ceil(h);
    if (o.fondo) { x.fillStyle = o.fondo; arrotondato(x, 0, 0, c.width, c.height, 28); x.fill(); }
    let y = o.pad; x.textAlign = 'center'; x.textBaseline = 'top';
    for (const r of righe) {
      x.font = `${r.peso || 700} ${r.size}px ${r.font || 'Bitter, Georgia, serif'}`;
      x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = o.fondo ? 0 : 14;
      x.fillStyle = r.colore || '#ffffff'; x.fillText(r.testo, c.width / 2, y); y += r.size * 1.2;
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    s.renderOrder = 9000; s.userData.aspetto = c.width / c.height; s.userData.righe = righe.length;
    return s;
  }
  function arrotondato(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  const etichette = new Set();
  function etichetta(righe, punto, altezzaAngolare) {
    const s = spriteTesto(righe, { larg: 768 }); scena.add(s);
    const e = { s, punto, ang: altezzaAngolare || 0.05 };
    etichette.add(e);
    e.togli = () => { scena.remove(s); s.material.map.dispose(); etichette.delete(e); };
    return e;
  }
  function aggiornaEtichette() {
    const occ = Mondo.occhio();
    for (const e of etichette) {
      const p = typeof e.punto === 'function' ? e.punto() : e.punto;
      e.s.position.copy(p);
      const d = occ.distanceTo(p), h = d * e.ang * (e.s.userData.righe || 1);
      e.s.scale.set(h * e.s.userData.aspetto, h, 1);
    }
  }

  // cartello e avviso: davanti agli occhi, poi svaniscono
  let scritta = null, tScritta = 0;
  function mostraScritta(righe, durata) {
    if (scritta) { camera.remove(scritta); scritta.material.map.dispose(); }
    scritta = spriteTesto(righe, { larg: 1400 }); camera.add(scritta);
    const h = 0.55; scritta.scale.set(h * scritta.userData.aspetto, h, 1); scritta.position.set(0, 0.15, -2.2);
    scritta.material.opacity = 0; tScritta = durata;
  }

  /* ---------- ciclo ---------- */
  Mondo.ogniFrame.add((dt) => {
    const xr = renderer.xr.isPresenting;
    // oggetti vicini alle mani: si illuminano
    const evid = new Set();
    for (const f of fonti) { f.vicina = xr && f.attivo && !f.tiene ? piuVicina(f) : null; if (f.vicina) evid.add(f.vicina); }
    for (const p of prese) { const si = evid.has(p) || !!p.tenuta; if (si !== !!p.evid) { p.evid = si; p.h.evidenzia?.(si); } }
    if (mouse.tiene) porta(mouse);
    for (const f of fonti) {
      f.raggio.visible = xr && f.attivo && !f.tiene && !f.vicina; f.grip.visible = xr && f.attivo;
      if (!xr || !f.attivo) { f.punto.visible = false; continue; }
      if (f.tiene) porta(f);
      const r = f.raggioMondo(), h = f.tiene || f.vicina ? null : colpisci(r.origine, r.dir);
      f.raggio.scale.z = h ? h.distance : 4; f.punto.visible = !!h; if (h) f.punto.position.copy(h.point);
      if (f.presa) f.presa.h.trascina?.(h && h.b === f.presa ? h : null, f);
      // levette (gamepad xr-standard: assi 2 e 3). Solo dei controller veri: sul telefono il dito
      // sullo schermo arriva come un gamepad con la posizione del tocco, e farebbe camminare
      const gp = f.gamepad; if (!gp || f.puntatore !== 'tracked-pointer') continue;
      tastoRichiamo(f);
      const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0] || 0, ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1] || 0;
      // finestra dei comandi aperta: la levetta di lato sfoglia le schede e non fa altro
      if (guida.aperta) { if (Math.abs(ax) > 0.7 && f.giraPronto) { guida.sfoglia(Math.sign(ax)); f.giraPronto = false; } if (Math.abs(ax) < 0.3) f.giraPronto = true; continue; }
      // chi tiene un oggetto che usa la levetta (per esempio il sestante) non cammina con quella mano
      if (f.tiene && f.tiene.p.h.levetta) { f.tiene.p.h.levetta(zona(ax), zona(ay), dt, f); continue; }
      // un oggetto che si regola col polso (il modellino della nave) ferma anche l'altra levetta:
      // camminare o girarsi mentre lo si ruota sposterebbe la mano rispetto al punto di partenza
      if (fonti.some((k) => k !== f && k.tiene && k.tiene.p.h.fermaPasso)) { cammina(0, 0, dt); continue; }
      const sola = fonti.filter((k) => k.attivo && k.puntatore === 'tracked-pointer').length === 1;
      if (f.mano === 'left' || sola) cammina(-zona(ay), zona(ax), dt);
      if (f.mano === 'right' && !sola) {
        // una direzione alla volta: girarsi e allontanare l'oggetto non si mescolano
        const [lx, ly] = unAsse(f, ax, ay);
        if (Math.abs(lx) > 0.7 && f.giraPronto) { gira(lx > 0 ? -1 : 1); f.giraPronto = false; }
        if (Math.abs(lx) < 0.3) f.giraPronto = true;
        // avanti/indietro: tenendo un oggetto lo allontana o lo avvicina; a mani libere fa salire o scendere
        if (ly) { if (f.tiene) allontana(f, -ly, dt); else sali(-ly, dt); }
      }
    }
    leveSchermo(dt);
    if (mouse.presa && !xr && !mouse.tiene) { const r = mouse.raggioMondo(), h = colpisci(r.origine, r.dir); mouse.presa.h.trascina?.(h && h.b === mouse.presa ? h : null, mouse); }
    if (Mondo.modo === 'prova') {
      const a = (tasti.KeyW ? 1 : 0) - (tasti.KeyS ? 1 : 0), d = (tasti.KeyD ? 1 : 0) - (tasti.KeyA ? 1 : 0);
      cammina(a, d, dt);
      const su = (tasti.KeyR ? 1 : 0) - (tasti.KeyF ? 1 : 0); if (su) sali(su, dt);
    }
    segui(dt);
    aggiornaEtichette();
    if (scritta) {
      tScritta -= dt;
      scritta.material.opacity = tScritta > 0.6 ? Math.min(1, scritta.material.opacity + dt * 3) : Math.max(0, tScritta / 0.6);
      if (tScritta <= 0) { camera.remove(scritta); scritta = null; }
    }
  });
  const zona = (v) => Math.abs(v) < 0.15 ? 0 : v;
  // La levetta lavora su un asse alla volta: quello spinto di più, finché non torna al centro
  function unAsse(f, x, y) {
    const m = Math.hypot(x, y);
    if (m < 0.2) { f.asse = null; return [0, 0]; }
    if (f.asse == null) { if (m < 0.35) return [0, 0]; f.asse = Math.abs(x) > Math.abs(y) ? 0 : 1; }
    return f.asse === 0 ? [x, 0] : [0, Math.abs(y) < 0.2 ? 0 : y];
  }
  // Tenendo un oggetto (senza levetta sua): più in là o più in qua, lungo la linea dalla mano all'oggetto
  function allontana(f, verso, dt) {
    const L = f.tiene && f.tiene.libero; if (!L || f.tiene.p.h.levetta) return;
    const l = L.d.length(); if (l < 1e-4) return;
    L.d.multiplyScalar(Math.min(6, Math.max(0.1, l + verso * dt * 1.5)) / l);
  }

  /* ---------- telefono con le camere: levette e tasti disegnati sullo schermo (dom-overlay) ---------- */
  const ar = document.createElement('div');
  ar.id = 'comandi-ar'; ar.hidden = true;
  ar.innerHTML = `<div class="ar-alto"><button type="button" data-ar="guida">Comandi</button><button type="button" class="ar-esci" data-ar="esci">Esci</button></div>
    <div class="ar-pad" data-pad="s"><span class="ar-nome">Cammina</span><span class="ar-pomo"></span></div>
    <div class="ar-pad" data-pad="d"><span class="ar-nome">Gira</span><span class="ar-pomo"></span></div>
    <div class="ar-guida" role="dialog" aria-label="Comandi" hidden></div>`;
  document.body.appendChild(ar);
  let schermo = false;
  const pad = { s: { ax: [0, 0] }, d: { ax: [0, 0], giraPronto: true } };
  // i tocchi su tasti e levette non diventano anche un «grilletto» nella scena
  ar.addEventListener('beforexrselect', (e) => { if (e.target !== ar) e.preventDefault(); });
  ar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ar]'); if (!b) return;
    if (b.dataset.ar === 'guida') guida.apri(); else if (b.dataset.ar === 'esci') esci();
  });
  ar.querySelectorAll('.ar-pad').forEach((el) => {
    const p = pad[el.dataset.pad], pomo = el.querySelector('.ar-pomo');
    let dito = null;
    const muovi = (e) => {
      const r = el.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      p.ax[0] = x; p.ax[1] = y; pomo.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
    };
    el.addEventListener('pointerdown', (e) => { dito = e.pointerId; e.preventDefault(); try { el.setPointerCapture(dito); } catch (err) { /* va lo stesso */ } muovi(e); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === dito) muovi(e); });
    const fine = (e) => { if (e.pointerId !== dito) return; dito = null; p.ax[0] = 0; p.ax[1] = 0; pomo.style.transform = ''; };
    el.addEventListener('pointerup', fine); el.addEventListener('pointercancel', fine);
  });
  function leveSchermo(dt) {
    if (!schermo) return;
    cammina(-zona(pad.s.ax[1]), zona(pad.s.ax[0]), dt);
    const x = pad.d.ax[0];
    if (Math.abs(x) > 0.7 && pad.d.giraPronto) { gira(x > 0 ? -1 : 1); pad.d.giraPronto = false; }
    if (Math.abs(x) < 0.3) pad.d.giraPronto = true;
  }

  /* ---------- finestra «Comandi» a schede (comandi.js): telefono e controller ---------- */
  const SCHEDE = {
    telefono: [
      { tab: 'Guardare', titolo: 'Muovi il telefono', fig: { tipo: 'telefono', cosa: 'muovi' }, testo: ['Muovi il telefono per guardarti intorno: la scena resta ferma nella stanza.'] },
      { tab: 'Toccare', titolo: 'Tocca', fig: { tipo: 'telefono', cosa: 'tocca' }, testo: ['Tocca i tasti del pannello di bordo, le stelle, i compartimenti.'] },
      { tab: 'Prendere', titolo: 'Prendere un oggetto', fig: { tipo: 'telefono', cosa: 'trascina' }, testo: ['Tocca un oggetto e tieni giù il dito: lo porti trascinando il dito e muovendo il telefono.', 'Lo lasci alzando il dito.'] },
      { tab: 'Levetta sinistra', titolo: 'Levetta sinistra: cammina', fig: { tipo: 'telefono', cosa: 'levette', lato: 's', frecce: { su: 'avanti', giu: 'indietro', sx: '', dx: '' } }, testo: ['Cammini verso dove guardi; di lato vai a sinistra o a destra.'] },
      { tab: 'Levetta destra', titolo: 'Levetta destra: gira', fig: { tipo: 'telefono', cosa: 'levette', lato: 'd', frecce: { sx: 'giri', dx: 'giri' } }, testo: ['Spingila di lato: giri di 30° alla volta.'] },
      { tab: 'Tasti', titolo: 'Comandi ed Esci', fig: { tipo: 'telefono', cosa: 'tasti', tasti: ['Comandi', 'Esci'], acceso: 0 }, testo: ['Comandi riapre questa finestra.', 'Esci torna allo schermo, alla stessa tappa.'] },
    ],
    controller: [
      { tab: 'Grilletto', titolo: 'Grilletto: punta e premi', fig: { tipo: 'lato', evid: 'grilletto', raggio: true, gesto: 'premi' }, testo: ['Punta col raggio i tasti del pannello di bordo, le stelle o i compartimenti e premi il grilletto con l\'indice.'] },
      { tab: 'Prendere', titolo: 'Prendere e portare', fig: { tipo: 'lato', evid: 'laterale', gesto: 'muovi' }, testo: ['Avvicina la mano a un oggetto che si illumina, o puntalo col raggio, e stringi il tasto laterale (va bene anche il grilletto).', 'Finché stringi, lo porti con la mano.'] },
      { tab: 'Girare', titolo: 'Girare l\'oggetto', fig: { tipo: 'lato', evid: 'laterale', gesto: 'ruota' }, testo: ['Tenendolo, ruota la mano: l\'oggetto gira su sé stesso, senza avvicinarsi né allontanarsi.'] },
      { tab: 'Allontanare', titolo: 'Levetta destra, tenendo un oggetto', fig: { tipo: 'alto', mano: 'destra', evid: 'levetta', frecce: { su: 'allontani', giu: 'avvicini' } }, testo: ['Avanti e indietro lo allontani o lo avvicini.', 'Una direzione alla volta: quella in cui la spingi di più, finché non torna al centro.'] },
      { tab: 'Camminare', titolo: 'Levetta sinistra: cammina', fig: { tipo: 'alto', mano: 'sinistra', evid: 'levetta', frecce: { su: 'avanti', giu: 'indietro', sx: '', dx: '' } }, testo: ['Cammini verso dove guardi; di lato vai a sinistra o a destra.', 'Con un solo controller, quello cammina.'] },
      { tab: 'Girarsi', titolo: 'Levetta destra: gira', fig: { tipo: 'alto', mano: 'destra', evid: 'levetta', frecce: { sx: 'giri', dx: 'giri' } }, testo: ['Di lato giri di 30° alla volta, attorno alla testa.'] },
      { tab: 'Salire', titolo: 'Levetta destra: sali e scendi', fig: { tipo: 'alto', mano: 'destra', evid: 'levetta', frecce: { su: 'sali', giu: 'scendi' } }, testo: ['A mani libere, avanti sali e indietro scendi: fino a 2 m più su o 1 m più giù.', 'Utile se sei seduto o se un oggetto ti resta troppo in alto o in basso. La regolazione resta nelle tappe successive.'] },
      { tab: 'Pannello', titolo: 'Spostare il pannello; A o X: davanti', fig: { tipo: 'alto', mano: 'destra', evid: 'tasto' }, testo: ['Il pannello di bordo ti segue con calma quando giri la testa.', 'Se ti copre qualcosa, prendilo per la maniglia d\'oro sotto (o col grilletto su un punto senza tasti, o col tasto laterale) e lascialo dove vuoi: resta lì.', 'Premi A (o X sull\'altro controller): torna subito davanti a te.'] },
      { tab: 'Modellino', titolo: 'Il modellino della nave', fig: { tipo: 'alto', mano: 'destra', evid: 'levetta', frecce: { su: 'beccheggio', giu: 'beccheggio', sx: 'accostata', dx: 'accostata' } }, testo: ['Mentre tieni il modellino, la levetta della stessa mano lo fa accostare (di lato) e beccheggiare (avanti e indietro).', 'Intanto l\'altra levetta non ti fa camminare: resti fermo davanti al modellino.'] },
      { tab: 'Sestante', titolo: 'Il sestante', fig: { tipo: 'alto', mano: 'destra', evid: 'levetta', frecce: { su: 'alidada su', giu: 'alidada giù', sx: 'tamburo', dx: 'tamburo' } }, testo: ['Prendi il sestante e portalo all\'occhio: compare il mirino. La levetta della mano che lo tiene lo regola.', 'Avanti e indietro: l\'alidada scorre finché la tieni spinta, sempre più svelta; a ogni grado senti un piccolo tocco.', 'Di lato: il tamburo, più veloce quanto più spingi; appena toccata, pochi decimi di primo.'] },
    ],
  };
  const guida = (() => {
    // nel visore (e nella VR simulata): un foglio davanti agli occhi; col raggio si puntano schede e tasti
    const cv = document.createElement('canvas'); cv.width = 2000; cv.height = 1150;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false }));
    m.renderOrder = 9900; m.visible = false; rig.add(m);
    const g = { aperta: false, i: 0, zone: [], daMostrare: false };
    const dom = ar.querySelector('.ar-guida');
    const finestra = typeof Comandi !== 'undefined' ? Comandi.finestraDOM(dom, { schede: SCHEDE, tipo: 'telefono', chiudi: () => g.chiudi() }) : null;
    function disegna() {
      g.i = Math.max(0, Math.min(SCHEDE.controller.length - 1, g.i));
      const r = Comandi.pannello(cv, SCHEDE.controller, g.i); g.zone = r.zone; tex.needsUpdate = true;
      m.scale.set(1.1, 1.1 * r.H / r.W, 1);
    }
    g.sfoglia = (passo) => { const n = g.i + passo; if (n >= 0 && n < SCHEDE.controller.length) { g.i = n; disegna(); } };
    g.apri = () => {
      if (typeof Comandi === 'undefined') return;
      if (schermo) { dom.hidden = false; finestra.mostra('telefono'); g.aperta = true; return; }
      g.i = 0; disegna();
      // a un metro davanti agli occhi, un po' sotto lo sguardo, nel sistema del rig
      const q = camera.quaternion, p = camera.position;
      const av = new THREE.Vector3(0, 0, -1).applyQuaternion(q); av.y = 0; if (av.lengthSq() < 1e-6) av.set(0, 0, -1); av.normalize();
      m.position.copy(p).addScaledVector(av, 1.0); m.position.y = p.y - 0.08;
      m.lookAt(rig.localToWorld(new THREE.Vector3(p.x, m.position.y, p.z)));
      m.visible = true; g.aperta = true;
    };
    g.chiudi = () => {
      if (g.aperta) { try { localStorage.setItem('alcomando.guida', '1'); } catch (e) { /* niente */ } }
      dom.hidden = true; m.visible = false; g.aperta = false;
    };
    bersaglio(m, {
      premi(hit) {
        const x = hit.uv.x * cv.width, y = (1 - hit.uv.y) * cv.height;
        const z = g.zone.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
        const id = z ? z.id : 'foglio';
        if (id === 'chiudi') g.chiudi();
        else if (id === 'prec') g.sfoglia(-1);
        else if (id === 'succ') g.sfoglia(1);
        else if (id === 'foglio') { if (g.i === SCHEDE.controller.length - 1) { g.i = 0; disegna(); } else g.sfoglia(1); }
        else if (id.startsWith('scheda:')) { g.i = Number(id.slice(7)); disegna(); }
      },
    });
    // la prima volta compare da sola, appena si sa dove sono gli occhi
    Mondo.ogniFrame.add(() => { if (g.daMostrare && camera.position.y > 0.3) { g.daMostrare = false; g.apri(); } });
    g.m = m;
    return g;
  })();

  /* ---------- entrare e uscire ---------- */
  async function supportata(tipo = 'immersive-vr') {
    try { return !!(navigator.xr && await navigator.xr.isSessionSupported(tipo)); } catch (e) { return false; }
  }
  // conCamere: sessione «immersive-ar», cioè con le camere del visore (passthrough): si vede la stanza vera
  let sessione = null, sessioneAR = false;
  async function entra(alUscire, conCamere) {
    // con le camere sul telefono: levette e tasti disegnati sopra la scena (dom-overlay)
    const opz = { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] };
    if (conCamere) { opz.optionalFeatures.push('dom-overlay'); opz.domOverlay = { root: ar }; }
    const s = await navigator.xr.requestSession(conCamere ? 'immersive-ar' : 'immersive-vr', opz);
    await renderer.xr.setSession(s);
    sessione = s; sessioneAR = !!conCamere;
    schermo = !!s.domOverlayState; ar.hidden = !schermo;
    // la prima volta la finestra dei comandi compare da sola
    let vista = false; try { vista = !!localStorage.getItem('alcomando.guida'); } catch (e) { /* niente */ }
    if (!vista) { if (schermo) guida.apri(); else guida.daMostrare = true; }
    Mondo.modo = 'vr';
    camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
    document.body.classList.add('immersivo');
    // fotogrammi più regolari: se il visore lo permette, 72 Hz fissi (i visori mobili reggono meglio 72 che 90)
    try { if (s.supportedFrameRates && s.updateTargetFrameRate && [...s.supportedFrameRates].includes(72)) s.updateTargetFrameRate(72); } catch (e) { /* facoltativo */ }
    Mondo.camere(sessioneAR); Mondo.leggero(true);
    s.addEventListener('end', () => { sessione = null; schermo = false; ar.hidden = true; guida.chiudi(); Mondo.camere(false); Mondo.leggero(false); if (alUscire) alUscire(); });
  }
  // esce dal visore (o dalla VR simulata)
  function esci() {
    if (sessione) { sessione.end(); return; }
    if (Mondo.modo === 'prova') { if (VR.esciProva) VR.esciProva(); else { location.hash = ''; location.reload(); } }
  }
  function avviaProva() {
    Mondo.modo = 'prova';
    camera.fov = 75; camera.updateProjectionMatrix();
    camera.position.set(0, ALTEZZA_PROVA, 0); applicaGuardo();
    document.body.classList.add('immersivo');
  }

  return {
    dissolvi, posto, vai, bersaglio, afferrabile, molla, prendiPannello, vibra, fonti, mouse, pannello, etichetta, spriteTesto, mostraScritta, entra, esci, supportata, avviaProva, arrotondato,
    guida, SCHEDE, pad, leveSchermo, unAsse, porta, prendi, allontana,
    comandi: () => guida.apri(),
    set provaSchermo(si) { schermo = si; ar.hidden = !si; },
    get conCamere() { return sessioneAR; },
    set suVuoto(f) { suVuoto = f; }, set onStringi(f) { onStringi = f; },
    get area() { return area; },
  };
})();
