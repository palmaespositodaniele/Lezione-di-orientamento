/* Finestra «Comandi»: schede con il disegno del tasto da premere e di cosa fa.
   Serie di schede: telefono (tocchi e levette sullo schermo), controller del visore, mani senza controller.
   Il contenuto lo dà chi la usa (libri, Al comando); qui solo i disegni e le due finestre:
   - finestraDOM: sopra lo schermo del telefono (dom-overlay), con la scelta Telefono / Controller;
   - pannello: una tela da mettere su un foglio nel visore, con le zone da puntare.
   I disegni sono schematici, non di una marca: grilletto sotto l'indice, tasto laterale sotto il medio,
   levetta sotto il pollice. Nessuna scritta sotto i 36 px sulla tela */
window.Comandi = (function () {
  const C = { carta: '#FBFAF4', corpo: '#E3E8EF', ink: '#0B2545', ink2: '#5B6B7C', ocra: '#C9A227', ocraT: '#8C7020', alone: 'rgba(201,162,39,0.30)' };
  const FONT = (n, b) => `${b ? '700 ' : ''}${Math.max(36, Math.round(n))}px Atkinson, "Segoe UI", sans-serif`;

  /* Pezzi di disegno ------------------------------------------------------- */
  function freccia(c, x0, y0, x1, y1, w) {
    const a = Math.atan2(y1 - y0, x1 - x0); const p = w * 3.2;
    c.strokeStyle = C.ocraT; c.fillStyle = C.ocraT; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - Math.cos(a) * p * 0.6, y1 - Math.sin(a) * p * 0.6); c.stroke();
    c.beginPath(); c.moveTo(x1, y1);
    c.lineTo(x1 - Math.cos(a - 0.45) * p, y1 - Math.sin(a - 0.45) * p);
    c.lineTo(x1 - Math.cos(a + 0.45) * p, y1 - Math.sin(a + 0.45) * p); c.closePath(); c.fill();
  }
  // Arco con la punta: per «gira» e «ruota la mano»
  function arco(c, x, y, r, a0, a1, w) {
    c.strokeStyle = C.ocraT; c.fillStyle = C.ocraT; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r, a0, a1, a1 < a0); c.stroke();
    const ex = x + Math.cos(a1) * r; const ey = y + Math.sin(a1) * r; const t = a1 > a0 ? a1 + Math.PI / 2 : a1 - Math.PI / 2;
    const p = w * 3.2;
    c.beginPath(); c.moveTo(ex + Math.cos(t) * p * 0.5, ey + Math.sin(t) * p * 0.5);
    c.lineTo(ex - Math.cos(t - 0.5) * p * 0.6, ey - Math.sin(t - 0.5) * p * 0.6);
    c.lineTo(ex - Math.cos(t + 0.5) * p * 0.6, ey - Math.sin(t + 0.5) * p * 0.6); c.closePath(); c.fill();
  }
  // Etichetta su un cartellino di carta: si legge anche sopra il disegno
  function etichetta(c, testo, x, y, f, allinea, forte) {
    c.font = FONT(f, forte !== false); const w = c.measureText(testo).width; const h = f * 1.25;
    const x0 = allinea === 'sx' ? x : allinea === 'dx' ? x - w : x - w / 2;
    c.fillStyle = C.carta; c.strokeStyle = C.ocra; c.lineWidth = 3;
    c.beginPath(); c.roundRect(x0 - 12, y - h / 2 - 4, w + 24, h + 8, 10); c.fill(); c.stroke();
    c.fillStyle = C.ink; c.textBaseline = 'middle'; c.fillText(testo, x0, y + 1); c.textBaseline = 'alphabetic';
  }
  function evidenzia(c, disegna) {
    c.save(); c.shadowColor = C.ocra; c.shadowBlur = 30; c.fillStyle = C.ocra; disegna(); c.fill(); c.restore();
    c.strokeStyle = C.ink; c.lineWidth = 4; disegna(); c.stroke();
  }
  function tratto(c, w) { c.strokeStyle = C.ink; c.lineWidth = w; c.lineJoin = 'round'; }

  /* Controller visto dall'alto: levetta e due tasti sulla testa */
  function controllerAlto(c, cx, cy, s, mano, evid) {
    const dx = mano === 'sinistra' ? -1 : 1;
    // Manico
    c.fillStyle = C.corpo; tratto(c, 5);
    c.beginPath(); c.moveTo(cx - 0.12 * s, cy + 0.02 * s); c.lineTo(cx - 0.085 * s, cy + 0.42 * s);
    c.quadraticCurveTo(cx, cy + 0.5 * s, cx + 0.085 * s, cy + 0.42 * s); c.lineTo(cx + 0.12 * s, cy + 0.02 * s); c.closePath(); c.fill(); c.stroke();
    // Testa
    c.beginPath(); c.ellipse(cx, cy - 0.1 * s, 0.21 * s, 0.19 * s, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    const lx = cx - dx * 0.06 * s; const ly = cy - 0.14 * s;
    // Tasti A/B a destra, X/Y a sinistra
    const tasti = mano === 'sinistra' ? ['X', 'Y'] : ['A', 'B'];
    [[0.09, -0.02], [0.13, -0.12]].forEach(([ox, oy], i) => {
      const bx = cx + dx * ox * s; const by = cy + oy * s;
      if (evid === 'tasto' && i === 0) evidenzia(c, () => { c.beginPath(); c.arc(bx, by, 0.034 * s, 0, Math.PI * 2); });
      else { c.fillStyle = C.carta; tratto(c, 4); c.beginPath(); c.arc(bx, by, 0.034 * s, 0, Math.PI * 2); c.fill(); c.stroke(); }
      c.fillStyle = C.ink2; c.font = `700 ${Math.round(0.04 * s)}px Atkinson, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(tasti[i], bx, by + 1); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    });
    // Levetta
    c.fillStyle = C.carta; tratto(c, 4); c.beginPath(); c.arc(lx, ly, 0.08 * s, 0, Math.PI * 2); c.fill(); c.stroke();
    const pomo = () => { c.beginPath(); c.arc(lx, ly, 0.052 * s, 0, Math.PI * 2); };
    if (evid === 'levetta') evidenzia(c, pomo); else { c.fillStyle = C.ink2; pomo(); c.fill(); }
    return { lx, ly };
  }
  /* Controller visto di lato, la punta verso destra: grilletto sotto la testa, tasto laterale sul manico */
  function controllerLato(c, cx, cy, s, evid) {
    c.fillStyle = C.corpo; tratto(c, 5);
    // Manico inclinato all'indietro
    c.beginPath(); c.moveTo(cx - 0.12 * s, cy - 0.12 * s); c.lineTo(cx + 0.1 * s, cy - 0.1 * s);
    c.lineTo(cx + 0.0 * s, cy + 0.38 * s); c.quadraticCurveTo(cx - 0.08 * s, cy + 0.45 * s, cx - 0.17 * s, cy + 0.36 * s); c.closePath(); c.fill(); c.stroke();
    // Testa
    c.beginPath(); c.ellipse(cx + 0.02 * s, cy - 0.17 * s, 0.24 * s, 0.09 * s, -0.12, 0, Math.PI * 2); c.fill(); c.stroke();
    // Grilletto: sotto la punta, dove arriva l'indice
    const gril = () => { c.beginPath(); c.moveTo(cx + 0.1 * s, cy - 0.09 * s); c.quadraticCurveTo(cx + 0.2 * s, cy - 0.06 * s, cx + 0.15 * s, cy + 0.06 * s); c.quadraticCurveTo(cx + 0.1 * s, cy + 0.0 * s, cx + 0.06 * s, cy - 0.02 * s); c.closePath(); };
    if (evid === 'grilletto') evidenzia(c, gril); else { c.fillStyle = C.ink2; gril(); c.fill(); }
    // Tasto laterale: sul fianco del manico, dove arriva il medio
    const lat = () => { c.save(); c.translate(cx - 0.035 * s, cy + 0.13 * s); c.rotate(0.2); c.beginPath(); c.roundRect(-0.035 * s, -0.11 * s, 0.07 * s, 0.22 * s, 0.035 * s); c.restore(); };
    if (evid === 'laterale') evidenzia(c, lat); else { c.fillStyle = C.ink2; lat(); c.fill(); }
    return { gx: cx + 0.17 * s, gy: cy - 0.01 * s, tx: cx - 0.035 * s, ty: cy + 0.13 * s, px: cx + 0.26 * s, py: cy - 0.2 * s };
  }
  // Frecce attorno a una levetta: su, giù, sinistra, destra, con le etichette
  function frecceLevetta(c, x, y, r, frecce, f) {
    const w = Math.max(6, r * 0.09); const g = r * 0.25;
    // Una freccia con l'etichetta vuota si disegna lo stesso: il verso basta
    if (frecce.su !== undefined) { freccia(c, x, y - g, x, y - r, w); if (frecce.su) etichetta(c, frecce.su, x, y - r - f * 0.9, f); }
    if (frecce.giu !== undefined) { freccia(c, x, y + g, x, y + r, w); if (frecce.giu) etichetta(c, frecce.giu, x, y + r + f * 0.9, f); }
    if (frecce.sx !== undefined) { freccia(c, x - g, y, x - r, y, w); if (frecce.sx) etichetta(c, frecce.sx, x - r - 14, y - f * 1.1, f, 'dx'); }
    if (frecce.dx !== undefined) { freccia(c, x + g, y, x + r, y, w); if (frecce.dx) etichetta(c, frecce.dx, x + r + 14, y - f * 1.1, f, 'sx'); }
  }
  function dito(c, x, y, s, ripple) {
    if (ripple) { c.strokeStyle = C.ocra; c.lineWidth = 4; [0.07, 0.11].forEach((r) => { c.beginPath(); c.arc(x, y, r * s, 0, Math.PI * 2); c.stroke(); }); }
    c.fillStyle = 'rgba(11,37,69,0.55)'; c.beginPath(); c.arc(x, y, 0.045 * s, 0, Math.PI * 2); c.fill();
  }
  // Telefono in verticale, con lo schermo; restituisce il rettangolo dello schermo
  function telefono(c, cx, cy, s, alto) {
    const w = 0.4 * s; const h = (alto || 0.78) * s;
    c.fillStyle = C.ink; c.beginPath(); c.roundRect(cx - w / 2, cy - h / 2, w, h, 0.05 * s); c.fill();
    const sc = { x: cx - w / 2 + 0.02 * s, y: cy - h / 2 + 0.04 * s, w: w - 0.04 * s, h: h - 0.08 * s };
    c.fillStyle = '#DDE6EE'; c.fillRect(sc.x, sc.y, sc.w, sc.h);
    return sc;
  }
  // I tasti disegnati dentro il telefono sono un'icona: il nome per esteso è nell'etichetta accanto
  function tastino(c, x, y, w, h, testo, acceso, f) {
    c.fillStyle = acceso ? C.ocra : C.ink; c.beginPath(); c.roundRect(x, y, w, h, 6); c.fill();
    c.fillStyle = acceso ? C.ink : C.carta; c.font = `700 ${Math.round(f)}px Atkinson, sans-serif`;
    while (c.measureText(testo).width > w - 6 && f > 8) { f -= 1; c.font = `700 ${Math.round(f)}px Atkinson, sans-serif`; } c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(testo, x + w / 2, y + h / 2 + 1); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }
  function levettaSchermo(c, x, y, r, acceso) {
    c.fillStyle = 'rgba(251,250,244,0.8)'; c.strokeStyle = C.ink; c.lineWidth = Math.max(3, r * 0.05);
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
    const pomo = () => { c.beginPath(); c.arc(x, y, r * 0.4, 0, Math.PI * 2); };
    if (acceso) evidenzia(c, pomo); else { c.fillStyle = C.ink; pomo(); c.fill(); }
  }

  /* Mano senza controller, vista dal dorso. posa 'pizzico': pollice e indice uniti; 'punta': indice teso.
     sx = -1 per la mano sinistra (specchiata). Restituisce la punta dell'indice */
  function capsula(c, x0, y0, x1, y1, r) {
    const L = Math.hypot(x1 - x0, y1 - y0);
    c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0));
    c.beginPath(); c.roundRect(-r, -r, L + 2 * r, 2 * r, r); c.fill(); c.stroke(); c.restore();
  }
  function manoDisegno(c, cx, cy, s, posa, sx, evid) {
    const X = (v) => cx + (sx || 1) * v * s; const Y = (v) => cy + v * s; const r = 0.034 * s;
    c.fillStyle = C.corpo; tratto(c, 4);
    let T;
    if (posa === 'punta') {
      T = [0.08, -0.42];
      [[0.02, -0.06, 0.03, -0.13], [-0.04, -0.06, -0.04, -0.12], [-0.09, -0.04, -0.1, -0.1]].forEach(([a, b, d, e]) => capsula(c, X(a), Y(b), X(d), Y(e), r));
      capsula(c, X(0.08), Y(-0.06), X(T[0]), Y(T[1]), r);
      capsula(c, X(0.13), Y(0.12), X(0.05), Y(0.02), r * 1.1);
    } else {
      // L'indice si piega verso il pollice, che sale dal fianco della mano
      T = [0.22, -0.2];
      [[0.02, -0.06, 0.0, -0.34], [-0.04, -0.06, -0.07, -0.31], [-0.09, -0.04, -0.15, -0.23]].forEach(([a, b, d, e]) => capsula(c, X(a), Y(b), X(d), Y(e), r));
      capsula(c, X(0.08), Y(-0.06), X(0.12), Y(-0.27), r);
      capsula(c, X(0.12), Y(-0.27), X(T[0] - 0.01), Y(T[1] - 0.01), r);
      capsula(c, X(0.15), Y(0.1), X(T[0] + 0.01), Y(T[1] + 0.03), r * 1.1);
    }
    c.fillStyle = C.corpo; tratto(c, 4);
    c.beginPath(); c.roundRect(cx - 0.13 * s, Y(-0.07), 0.26 * s, 0.27 * s, 0.07 * s); c.fill(); c.stroke();
    const tx = X(T[0]); const ty = Y(T[1]);
    if (evid) { c.save(); c.fillStyle = C.alone; c.beginPath(); c.arc(tx, ty, 0.07 * s, 0, Math.PI * 2); c.fill(); c.strokeStyle = C.ocra; c.lineWidth = 5; c.stroke(); c.restore(); }
    return { tx, ty };
  }
  // Un modellino di nave, piccolo, per i disegni del telefono
  function naveIcona(c, x, y, w) {
    c.fillStyle = C.ink;
    c.beginPath(); c.moveTo(x - w / 2, y - w * 0.08); c.lineTo(x + w / 2, y - w * 0.08); c.lineTo(x + w * 0.38, y + w * 0.12); c.lineTo(x - w * 0.42, y + w * 0.12); c.closePath(); c.fill();
    c.fillRect(x - w * 0.25, y - w * 0.26, w * 0.22, w * 0.18);
  }

  /* La figura di una scheda, dentro il riquadro (x, y, w, h). f = misura delle scritte */
  function figura(c, fig, x, y, w, h, f) {
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    const s = Math.min(w, h * 1.05); const cx = x + w / 2; const cy = y + h / 2;
    const k = fig.tipo;
    if (k === 'lato') {
      const p = controllerLato(c, cx - 0.08 * s, cy + 0.02 * s, s, fig.evid);
      if (fig.evid === 'grilletto') {
        c.strokeStyle = C.ocraT; c.lineWidth = 4; c.beginPath(); c.moveTo(p.gx, p.gy + 0.04 * s); c.lineTo(p.gx + 0.06 * s, p.gy + 0.14 * s); c.stroke();
        etichetta(c, 'Grilletto (indice)', p.gx + 0.06 * s, p.gy + 0.19 * s, f);
      }
      if (fig.evid === 'laterale') {
        c.strokeStyle = C.ocraT; c.lineWidth = 4; c.beginPath(); c.moveTo(p.tx + 0.04 * s, p.ty + 0.06 * s); c.lineTo(p.tx + 0.12 * s, p.ty + 0.22 * s); c.stroke();
        etichetta(c, 'Tasto laterale (medio)', p.tx + 0.12 * s, p.ty + 0.27 * s, f);
      }
      if (fig.raggio) {
        c.strokeStyle = C.ink; c.lineWidth = 5; c.setLineDash([16, 12]);
        c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(x + w - 0.03 * s, p.py - 0.04 * s); c.stroke(); c.setLineDash([]);
        etichetta(c, 'punta', x + w - 0.12 * s, p.py - 0.12 * s, f);
      }
      if (fig.gesto === 'premi') freccia(c, p.gx + 0.16 * s, p.gy - 0.02 * s, p.gx + 0.04 * s, p.gy - 0.02 * s, 8);
      if (fig.gesto === 'ruota') { arco(c, cx - 0.08 * s, cy + 0.02 * s, 0.4 * s, -2.4, -0.7, 10); etichetta(c, 'ruota la mano', cx - 0.08 * s, y + 0.06 * s, f); }
      if (fig.gesto === 'muovi') {
        const mx = x + w - 0.16 * s; const my = y + 0.2 * s; const L = 0.11 * s;
        [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([a, b]) => freccia(c, mx, my, mx + a * L, my + b * L, 7));
        etichetta(c, 'muovi la mano', x + w - 24, my + L + f * 1.1, f, 'dx');
      }
    } else if (k === 'alto' || k === 'due') {
      const mani = k === 'due' ? [['sinistra', fig.sx], ['destra', fig.dx]] : [[fig.mano || 'destra', fig.frecce]];
      mani.forEach(([mano, frecce], i) => {
        const ox = k === 'due' ? x + w * (i ? 0.75 : 0.25) : cx; const ss = k === 'due' ? s * 0.62 : s * 0.78;
        const p = controllerAlto(c, ox, cy + 0.12 * ss, ss, mano, fig.evid);
        if (fig.gesto === 'premi') { freccia(c, p.lx, p.ly - 0.28 * ss, p.lx, p.ly - 0.09 * ss, 8); etichetta(c, 'premi', p.lx, p.ly - 0.36 * ss, f); }
        if (frecce) frecceLevetta(c, p.lx, p.ly, 0.24 * ss, frecce, f);
        etichetta(c, mano === 'sinistra' ? 'Sinistro' : 'Destro', ox, y + h - f * 0.9, f, 'centro', false);
      });
    } else if (k === 'mano') {
      const g = fig.gesto;
      if (g === 'due') {
        // Due mani che pizzicano: allargarle ingrandisce, ruotarle gira
        const a = manoDisegno(c, x + w * 0.27, cy + 0.12 * s, s * 0.62, 'pizzico', -1, true);
        const b = manoDisegno(c, x + w * 0.73, cy + 0.12 * s, s * 0.62, 'pizzico', 1, true);
        // Le frecce sopra le mani, per non coprire le dita
        const my = Math.min(a.ty, b.ty) - 0.22 * s;
        freccia(c, cx - 0.04 * s, my, a.tx, my, 8); freccia(c, cx + 0.04 * s, my, b.tx, my, 8);
        etichetta(c, 'allarga o stringi', cx, y + 0.07 * s, f);
        arco(c, cx, cy + 0.18 * s, 0.17 * s, 0.4, 2.7, 8);
        etichetta(c, 'ruota le mani', cx, y + h - f * 0.9, f);
      } else if (g === 'dito') {
        // L'indice tocca un tasto della pagina
        c.fillStyle = C.carta; tratto(c, 4); c.beginPath(); c.rect(x + 0.08 * s, y + 0.1 * s, w - 0.16 * s, 0.3 * s); c.fill(); c.stroke();
        const bx = cx + 0.02 * s; const by = y + 0.2 * s;
        tastino(c, bx - 0.11 * s, by - 0.04 * s, 0.22 * s, 0.08 * s, 'Avanti', true, f * 0.8);
        const p = manoDisegno(c, cx - 0.06 * s, by + 0.42 * s, s * 0.9, 'punta', 1, false);
        dito(c, p.tx, p.ty, s, true);
        etichetta(c, 'tocca con l\'indice', x + w - 24, y + h - f * 0.9, f, 'dx');
      } else {
        const p = manoDisegno(c, cx - 0.2 * s, cy + 0.12 * s, s * 0.9, 'pizzico', 1, true);
        etichetta(c, 'pollice + indice', p.tx, p.ty + 0.5 * s, f);
        if (fig.raggio) {
          c.strokeStyle = C.ink; c.lineWidth = 5; c.setLineDash([16, 12]);
          c.beginPath(); c.moveTo(p.tx + 0.06 * s, p.ty - 0.03 * s); c.lineTo(x + w - 0.03 * s, p.ty - 0.12 * s); c.stroke(); c.setLineDash([]);
          etichetta(c, 'punta', x + w - 0.14 * s, p.ty - 0.2 * s, f);
        }
        if (g === 'porta') {
          const mx = x + w - 0.18 * s; const my = y + 0.24 * s; const L = 0.11 * s;
          [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([u, v]) => freccia(c, mx, my, mx + u * L, my + v * L, 7));
          etichetta(c, 'muovi la mano', x + w - 24, my + L + f * 1.1, f, 'dx');
        }
      }
    } else if (k === 'telefono') {
      const sc = telefono(c, cx, cy, s * 0.95);
      const fp = f * 0.9;
      if (fig.cosa === 'sposta') {
        // Un dito trascina il modellino
        const nx = sc.x + sc.w * 0.4; const ny = sc.y + sc.h * 0.55;
        naveIcona(c, nx, ny, sc.w * 0.45);
        c.setLineDash([12, 10]); freccia(c, nx, ny + 0.04 * s, nx + 0.1 * s, ny - 0.16 * s, 7); c.setLineDash([]);
        dito(c, nx, ny + 0.04 * s, s, true);
        etichetta(c, 'trascina col dito', cx, y + 0.06 * s, f);
      } else if (fig.cosa === 'due') {
        // Due dita sul modellino: si allargano e ruotano
        const nx = cx; const ny = sc.y + sc.h * 0.5;
        naveIcona(c, nx, ny, sc.w * 0.5);
        const d = 0.09 * s;
        freccia(c, nx - 0.03 * s, ny + 0.03 * s, nx - d - 0.04 * s, ny + d + 0.03 * s, 7); freccia(c, nx + 0.03 * s, ny - 0.03 * s, nx + d + 0.04 * s, ny - d - 0.03 * s, 7);
        dito(c, nx - 0.04 * s, ny + 0.04 * s, s, false); dito(c, nx + 0.04 * s, ny - 0.04 * s, s, false);
        etichetta(c, 'allarga o stringi', cx, y + 0.06 * s, f);
        arco(c, cx, cy, 0.42 * s, 0.4, 1.4, 10);
        etichetta(c, 'ruota', cx + 0.3 * s, y + h - f * 0.9, f);
      }
      if (fig.cosa === 'muovi') {
        c.fillStyle = C.ink; c.fillRect(sc.x + sc.w * 0.25, sc.y + sc.h * 0.4, sc.w * 0.5, sc.h * 0.18);
        arco(c, cx, cy, 0.42 * s, Math.PI * 0.8, Math.PI * 2.2, 10);
        etichetta(c, 'guardati intorno', cx, y + 0.06 * s, f);
      } else if (fig.cosa === 'tocca') {
        c.fillStyle = C.carta; c.fillRect(sc.x + 0.03 * s, sc.y + 0.12 * s, sc.w - 0.06 * s, sc.h * 0.6);
        tastino(c, sc.x + sc.w - 0.2 * s, sc.y + sc.h * 0.6, 0.15 * s, 0.07 * s, 'Avanti', true, fp * 0.7);
        dito(c, sc.x + sc.w - 0.12 * s, sc.y + sc.h * 0.6 + 0.035 * s, s, true);
        etichetta(c, 'tocca', cx + 0.22 * s, cy + 0.15 * s, f, 'sx');
      } else if (fig.cosa === 'trascina') {
        const gx = cx - 0.05 * s; const gy = cy + 0.05 * s;
        c.fillStyle = C.ocra; c.beginPath(); c.arc(gx, gy, 0.05 * s, 0, Math.PI * 2); c.fill();
        c.setLineDash([12, 10]); freccia(c, gx, gy, gx + 0.12 * s, gy - 0.18 * s, 7); c.setLineDash([]);
        dito(c, gx, gy, s, false);
        etichetta(c, 'tocca e trascina', cx, y + 0.06 * s, f);
      } else if (fig.cosa === 'tasti') {
        // I tasti in alto sullo schermo, uno acceso
        const nomi = fig.tasti; const tw = (sc.w - 0.02 * s * (nomi.length + 1)) / nomi.length;
        nomi.forEach((n, i) => tastino(c, sc.x + 0.02 * s + i * (tw + 0.02 * s), sc.y + 0.02 * s, tw, 0.07 * s, n, i === fig.acceso, fp * 0.62));
        const ax = sc.x + 0.02 * s + fig.acceso * (tw + 0.02 * s) + tw / 2;
        dito(c, ax, sc.y + 0.055 * s, s, true);
        etichetta(c, nomi[fig.acceso], cx + 0.22 * s, sc.y + 0.2 * s, f, 'sx');
        if (fig.nota) etichetta(c, fig.nota, cx, y + h - f, f);
      } else if (fig.cosa === 'levette') {
        // Le levette in basso sullo schermo; quella accesa ingrandita accanto, con le frecce
        const r = 0.06 * s;
        const lati = fig.due ? ['s', 'd'] : [fig.lato];
        levettaSchermo(c, sc.x + r + 0.02 * s, sc.y + sc.h - r - 0.03 * s, r, lati.includes('s'));
        levettaSchermo(c, sc.x + sc.w - r - 0.02 * s, sc.y + sc.h - r - 0.03 * s, r, lati.includes('d'));
      }
      c.restore();
      if (fig.cosa === 'levette') {
        // Disegnata di nuovo, grande, fuori dal telefono
        c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
        c.fillStyle = 'rgba(251,250,244,0.92)'; c.fillRect(x, y, w, h);
        const due = fig.due; const r = (due ? 0.13 : 0.15) * s;
        const posti = due ? [[x + w * 0.27, 's', fig.sx], [x + w * 0.73, 'd', fig.dx]] : [[cx, fig.lato, fig.frecce]];
        posti.forEach(([px, lato, frecce]) => {
          levettaSchermo(c, px, cy - 0.02 * s, r, true);
          frecceLevetta(c, px, cy - 0.02 * s, r * 1.35, frecce, f);
          if (!due) etichetta(c, lato === 's' ? 'in basso a sinistra' : 'in basso a destra', px, y + h - f * 0.8, f, 'centro', false);
        });
        if (due) { etichetta(c, 'sinistra', x + w * 0.27, y + h - f * 0.8, f, 'centro', false); etichetta(c, 'destra', x + w * 0.73, y + h - f * 0.8, f, 'centro', false); }
      }
    }
    c.restore();
  }

  function aCapo(c, testo, larg) {
    const r = []; let riga = '';
    testo.split(' ').forEach((p) => { const prova = riga ? `${riga} ${p}` : p; if (riga && c.measureText(prova).width > larg) { r.push(riga); riga = p; } else riga = prova; });
    if (riga) r.push(riga);
    return r;
  }

  /* Nel visore: tutta la finestra su una tela. Restituisce le zone da puntare (in pixel della tela) */
  function pannello(cv, schede, i, nota) {
    const W = 2000; const H = 1150; cv.width = W; cv.height = H;
    const c = cv.getContext('2d'); const M = 60; const zone = [];
    c.fillStyle = C.carta; c.fillRect(0, 0, W, H);
    c.strokeStyle = C.ink; c.lineWidth = 8; c.strokeRect(4, 4, W - 8, H - 8);
    c.fillStyle = C.ink; c.font = '700 64px Bitter, Georgia, serif'; c.fillText('Comandi', M, M + 58);
    c.font = FONT(40); c.fillStyle = C.ink2; c.textAlign = 'right'; c.fillText(`${i + 1} / ${schede.length}`, W - M, M + 52); c.textAlign = 'left';
    // Le schede: una riga di linguette
    const ty = 150; const th = 76; const tw = (W - 2 * M) / schede.length;
    schede.forEach((sch, j) => {
      const x = M + j * tw;
      c.fillStyle = j === i ? C.ink : C.carta; c.strokeStyle = C.ink; c.lineWidth = 3;
      c.beginPath(); c.roundRect(x + 4, ty, tw - 8, th, 8); c.fill(); c.stroke();
      // con tante schede le linguette si stringono: la scritta si rimpicciolisce per starci
      let fs = 36; c.font = FONT(fs, true); while (fs > 20 && c.measureText(sch.tab).width > tw - 20) { fs -= 2; c.font = FONT(fs, true); }
      c.fillStyle = j === i ? C.carta : C.ink; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(sch.tab, x + tw / 2, ty + th / 2 + 2); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      zone.push({ id: `scheda:${j}`, x, y: ty, w: tw, h: th });
    });
    const sch = schede[i];
    c.fillStyle = '#F1F3F6'; c.fillRect(M, 260, 900, 740);
    figura(c, sch.fig, M, 260, 900, 740, 40);
    // Il testo accanto
    const tx = 1020; const larg = W - M - tx; let y = 300;
    c.fillStyle = C.ink; c.font = FONT(52, true);
    aCapo(c, sch.titolo, larg).forEach((r) => { y += 58; c.fillText(r, tx, y); });
    y += 16;
    c.font = FONT(42);
    sch.testo.forEach((par) => { c.fillStyle = C.ink; aCapo(c, par, larg).forEach((r) => { y += 54; c.fillText(r, tx, y); }); y += 22; });
    // Piede: indietro, avanti, chiudi
    const by = 1030; const bh = 90;
    const bottone = (id, testo, x, bw, on) => {
      c.fillStyle = on ? C.ink : C.carta; c.strokeStyle = C.ink; c.lineWidth = 4;
      c.beginPath(); c.roundRect(x, by, bw, bh, 8); c.fill(); c.stroke();
      c.fillStyle = on ? C.carta : C.ink2; c.font = FONT(40, true); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(testo, x + bw / 2, by + bh / 2 + 2); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      zone.push({ id, x, y: by, w: bw, h: bh });
    };
    bottone('prec', '◀ Indietro', M, 330, i > 0);
    bottone('succ', 'Avanti ▶', W - M - 330, 330, i < schede.length - 1);
    bottone('chiudi', 'Chiudi', W / 2 - 150, 300, true);
    // L'aiuto sta sotto il testo, a destra: non tocca le scritte della figura
    c.fillStyle = C.ocraT; c.font = FONT(36); c.textAlign = 'right';
    c.fillText(nota || 'Punta e premi il grilletto · levetta di lato per sfogliare', W - M, by - 18); c.textAlign = 'left';
    return { zone, W, H };
  }

  /* Sullo schermo del telefono: la finestra dentro el (vuoto). opz: { schede: {telefono, controller, mani?}, tipo, chiudi() }.
     Una serie di schede per ogni chiave: telefono, controller del visore, mani senza controller */
  const NOMI = { telefono: 'Telefono', controller: 'Controller', mani: 'Mani' };
  function finestraDOM(el, opz) {
    let tipo = opz.tipo || 'telefono'; let i = 0;
    const tipi = Object.keys(opz.schede).map((t) => `<button type="button" data-cm="${t}">${NOMI[t] || t}</button>`).join('');
    el.innerHTML = `<div class="cm-testa"><h2>Comandi</h2>
        <span class="cm-tipo" role="group" aria-label="Comandi per">${tipi}</span></div>
      <div class="cm-schede" role="tablist"></div>
      <canvas class="cm-figura" width="900" height="740" role="img"></canvas>
      <h3 class="cm-titolo"></h3><div class="cm-testo"></div>
      <div class="cm-piede"><button type="button" data-cm="prec">◀</button><span class="cm-n"></span><button type="button" data-cm="succ">▶</button><button type="button" data-cm="chiudi">Chiudi</button></div>`;
    const cv = el.querySelector('.cm-figura');
    function mostra() {
      const lista = opz.schede[tipo];
      i = Math.max(0, Math.min(lista.length - 1, i));
      el.querySelectorAll('.cm-tipo button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cm === tipo)));
      el.querySelector('.cm-schede').innerHTML = lista.map((s, j) => `<button type="button" role="tab" data-cm="scheda:${j}" aria-selected="${j === i}">${s.tab}</button>`).join('');
      const s = lista[i];
      const c = cv.getContext('2d'); c.fillStyle = '#F1F3F6'; c.fillRect(0, 0, cv.width, cv.height);
      figura(c, s.fig, 0, 0, cv.width, cv.height, 44);
      cv.setAttribute('aria-label', s.titolo);
      el.querySelector('.cm-titolo').textContent = s.titolo;
      el.querySelector('.cm-testo').innerHTML = s.testo.map((p) => `<p>${p.replace(/[&<>]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]))}</p>`).join('');
      el.querySelector('.cm-n').textContent = `${i + 1} / ${lista.length}`;
      el.querySelector('[data-cm="prec"]').disabled = i === 0;
      el.querySelector('[data-cm="succ"]').disabled = i === lista.length - 1;
      const t = el.querySelector('[aria-selected="true"]'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cm]'); if (!b) return;
      const a = b.dataset.cm;
      if (a === 'chiudi') { if (opz.chiudi) opz.chiudi(); return; }
      if (a === 'prec') i -= 1; else if (a === 'succ') i += 1;
      else if (a.startsWith('scheda:')) i = Number(a.slice(7));
      else { tipo = a; i = 0; }
      mostra();
    });
    return { mostra: (t) => { if (t) { tipo = t; i = 0; } mostra(); }, scheda: () => ({ tipo, i }) };
  }

  return { figura, pannello, finestraDOM, C };
})();
