/* Day map: plain SVG, no libraries or tiles, so it works offline.
   Draws the trip's optional basemap (coast, rail lines, stations, area labels), the day's numbered stops and a dotted route. */
const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs, parent, text) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

const TripGeo = {
  setup(trip) {
    const P = trip.places || {};
    const pts = Object.values(P).filter(p => isFinite(p.lat) && isFinite(p.lon));
    const lat0 = pts.length ? pts.reduce((s, p) => s + p.lat, 0) / pts.length : 0;
    const lon0 = pts.length ? pts.reduce((s, p) => s + p.lon, 0) / pts.length : 0;
    const KX = Math.cos(lat0 * Math.PI / 180) * 100;
    this.trip = trip; this.P = P;
    this.proj = ([la, lo]) => [(lo - lon0) * KX, -(la - lat0) * 100];
    this.ll = k => [P[k].lat, P[k].lon];
  },
  has(k) { return k && this.P[k] && isFinite(this.P[k].lat); },
  homeKey() { return this.trip.home && this.has(this.trip.home) ? this.trip.home : null; },
  stops(day) { const o = []; const h = this.homeKey(); (day.events || []).forEach(e => { if (this.has(e.place) && e.place !== h && !o.includes(e.place)) o.push(e.place); }); return o; },
  startOf(day) { return this.has(day.start) ? day.start : this.homeKey(); },
  endOf(day) {
    if (this.has(day.end)) return day.end;
    const last = [...(day.events || [])].reverse().find(e => this.has(e.place));
    return last ? last.place : this.homeKey();
  },
  seq(day) {
    if (!this.stops(day).length) return [];
    const q = [this.startOf(day), ...(day.events || []).map(e => e.place).filter(k => this.has(k)), this.endOf(day)].filter(Boolean);
    return q.filter((k, i) => i === 0 || k !== q[i - 1]);
  },
  dist(a, b) { const A = this.P[a], B = this.P[b]; return Math.hypot((A.lat - B.lat) * 111, (A.lon - B.lon) * 111 * Math.cos(A.lat * Math.PI / 180)); },
  llq(k) { const p = this.P[k]; return p.useQuery && p.q ? p.q : p.lat.toFixed(5) + "," + p.lon.toFixed(5); },
  gq(q) { return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q); },
  mapURL(k) { const p = this.P[k]; return p.url || this.gq(p.q || (p.lat + "," + p.lon)); },
  dirURL(pts, mode) {
    const o = pts[0], d = pts[pts.length - 1], w = pts.slice(1, -1);
    return "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(this.llq(o)) + "&destination=" + encodeURIComponent(this.llq(d)) +
      (w.length ? "&waypoints=" + encodeURIComponent(w.map(k => this.llq(k)).join("|")) : "") + "&travelmode=" + mode;
  },
  /* Google Maps on phones takes at most 3 waypoints and none for transit, so a day becomes
     transit legs (A -> B) and walking loops of up to 5 points. */
  legs(day) {
    const q = this.seq(day); const legs = []; let walk = null;
    for (let i = 1; i < q.length; i++) {
      const a = q[i - 1], b = q[i];
      if (this.dist(a, b) > 1.6) { if (walk && walk.pts.length > 1) legs.push(walk); walk = null; legs.push({ mode: "transit", pts: [a, b] }); }
      else { if (!walk) walk = { mode: "walking", pts: [a] }; walk.pts.push(b); if (walk.pts.length === 5) { legs.push(walk); walk = { mode: "walking", pts: [b] }; } }
    }
    if (walk && walk.pts.length > 1) legs.push(walk);
    return legs.map(l => ({ ...l, url: this.dirURL(l.pts, l.mode) }));
  },
  getHere(day, p) {
    const q = this.seq(day); const i = q.indexOf(p, 1); if (i < 1) return "";
    const prev = q[i - 1]; const mode = this.dist(prev, p) > 1.6 ? "transit" : "walking";
    return "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(this.llq(prev)) + "&destination=" + encodeURIComponent(this.P[p].q || this.llq(p)) + "&travelmode=" + mode;
  }
};

function MapView(svg, opts = {}) {
  const G = TripGeo, P = G.P, bm = G.trip.basemap || {};
  const lineD = pts => "M" + pts.map(p => G.proj(p).map(v => v.toFixed(3)).join(",")).join("L");
  const self = { svg, T: { k: 1, x: 0, y: 0 }, W: 600, H: 420, day: null, sel: null, onPick: opts.onPick || (() => { }) };
  svg.innerHTML = "";
  const root = svgEl("g", {}, svg), over = svgEl("g", {}, svg);
  if (bm.land && bm.land.length) (bm.land).forEach(r => svgEl("path", { class: "land", d: "M" + r.map(([x, y]) => G.proj([y, x]).map(v => v.toFixed(2)).join(",")).join("L") + "Z" }, root));
  else svg.closest(".mapbox") && svg.closest(".mapbox").classList.add("noland");
  (bm.lines || []).forEach(l => svgEl("path", { class: "rail", d: lineD(l) }, root));
  const routeEl = svgEl("path", { class: "route" }, root);
  const homeK = G.homeKey(), homeName = (G.trip.homeLabel || (homeK && P[homeK].name) || "Home");
  self.size = () => { const r = svg.getBoundingClientRect(); self.W = r.width || 600; self.H = r.height || 420; svg.setAttribute("viewBox", `0 0 ${self.W} ${self.H}`); };
  self.apply = () => { const { k, x, y } = self.T; root.setAttribute("transform", `translate(${x},${y}) scale(${k})`); self.drawOver(); };
  self.at = ll => { const [px, py] = G.proj(ll); return [px * self.T.k + self.T.x, py * self.T.k + self.T.y]; };
  let anim = null;
  self.go = (to, dur = 500) => {
    cancelAnimationFrame(anim); const from = { ...self.T };
    if (!dur || matchMedia("(prefers-reduced-motion: reduce)").matches) { self.T = to; self.apply(); return; }
    const t0 = performance.now(); const lk0 = Math.log(from.k), lk1 = Math.log(to.k);
    const step = now => {
      let t = Math.min(1, (now - t0) / dur); t = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const k = Math.exp(lk0 + (lk1 - lk0) * t);
      const c0 = [(self.W / 2 - from.x) / from.k, (self.H / 2 - from.y) / from.k], c1 = [(self.W / 2 - to.x) / to.k, (self.H / 2 - to.y) / to.k];
      const cx = c0[0] + (c1[0] - c0[0]) * t, cy = c0[1] + (c1[1] - c0[1]) * t;
      self.T = { k, x: self.W / 2 - cx * k, y: self.H / 2 - cy * k }; self.apply(); if (t < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };
  self.fit = (pts, dur) => {
    if (!pts.length) return;
    const xy = pts.map(G.proj); const xs = xy.map(p => p[0]), ys = xy.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const span = Math.max(x1 - x0, y1 - y0, 0.6);
    const k = Math.min(self.W * .72 / Math.max(x1 - x0, span * .5), self.H * .72 / Math.max(y1 - y0, span * .5), 1500);
    self.go({ k, x: self.W / 2 - k * (x0 + x1) / 2, y: self.H / 2 - k * (y0 + y1) / 2 }, dur);
  };
  self.zoomBy = (f, cx = self.W / 2, cy = self.H / 2, dur = 250) => { const k = Math.max(.6, Math.min(3000, self.T.k * f)); const r = k / self.T.k; self.go({ k, x: cx - (cx - self.T.x) * r, y: cy - (cy - self.T.y) * r }, dur); };
  self.focus = key => { const [x, y] = G.proj(G.ll(key)); const k = Math.max(self.T.k, 900); self.go({ k, x: self.W / 2 - k * x, y: self.H / 2 - k * y }, 450); };
  self.view = dur => {
    const d = self.day; if (!d) return; const s = G.stops(d);
    let pts = s.map(G.ll);
    if (d.fitHome && homeK) pts.push(G.ll(homeK));
    const st = G.startOf(d); if (st && st !== homeK) pts.push(G.ll(st));
    if (!pts.length) pts = Object.keys(P).filter(k => G.has(k)).map(G.ll);
    self.fit(pts, dur);
  };
  self.setDay = (d, dur) => { self.day = d; self.sel = null; const rp = G.seq(d).map(G.ll); routeEl.setAttribute("d", rp.length > 1 ? lineD(rp) : ""); self.view(dur); };
  self.drawOver = () => {
    while (over.firstChild) over.removeChild(over.firstChild);
    const k = self.T.k, W = self.W, H = self.H, at = self.at;
    if (k < 70) (bm.labels || []).forEach(([n, ll]) => { const [x, y] = at(ll); svgEl("text", { class: "city", x, y }, over, n); });
    if (k > 55) (bm.stations || []).forEach(([n, ll]) => { const [x, y] = at(ll); if (x < -50 || x > W + 50 || y < -20 || y > H + 20) return; const g = svgEl("g", { class: "stn" }, over); svgEl("circle", { cx: x, cy: y, r: 3.5 }, g); if (k > 90) svgEl("text", { x: x + 6, y: y - 5 }, g, n); });
    const d = self.day; if (!d) return;
    const list = G.stops(d); const boxes = [];
    const place = (x, y, w) => {
      const c = [[x + 14, y + 4, "start"], [x - 14, y + 4, "end"], [x, y - 16, "middle"], [x, y + 25, "middle"]];
      for (const [lx, ly, a] of c) {
        const bx = a === "start" ? lx : a === "end" ? lx - w : lx - w / 2; const b = [bx, ly - 12, bx + w, ly + 3];
        if (!boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) && bx > 2 && bx + w < W - 2 && ly > 14 && ly < H - 4) { boxes.push(b); return [lx, ly, a]; }
      }
      return null;
    };
    const pinXY = list.map(s => at(G.ll(s)));
    pinXY.forEach(([x, y]) => boxes.push([x - 11, y - 11, x + 11, y + 11]));
    if (homeK) {
      const [hx, hy] = at(G.ll(homeK)); const homeIn = hx > -12 && hx < W + 12 && hy > -12 && hy < H + 12;
      if (homeIn) {
        boxes.push([hx - 11, hy - 11, hx + 11, hy + 11]);
        const g = svgEl("g", { class: "homemk", transform: `translate(${hx},${hy})` }, over); svgEl("rect", { x: -11, y: -11, width: 22, height: 22, rx: 6 }, g); svgEl("path", { d: "M-6,1 L0,-6 L6,1 L6,6 L-6,6 Z" }, g); svgEl("title", {}, g, homeName);
        const L = place(hx, hy, homeName.length * 7 + 4); if (L) svgEl("text", { class: "homel", x: L[0], y: L[1], "text-anchor": L[2] }, over, homeName);
      } else if (G.startOf(d) === homeK || G.endOf(d) === homeK) {
        const cx = W / 2, cy = H / 2, dx = hx - cx, dy = hy - cy; const s = Math.min((W / 2 - 60) / Math.abs(dx || 1), (H / 2 - 24) / Math.abs(dy || 1));
        const ax = cx + dx * s, ay = cy + dy * s; const ang = Math.atan2(dy, dx) * 180 / Math.PI;
        svgEl("path", { d: "M0,-6 L12,0 L0,6 Z", transform: `translate(${ax},${ay}) rotate(${ang})`, fill: "var(--torii)" }, over);
        svgEl("text", { class: "offarrow", x: ax - (dx > 0 ? 8 : -8), y: ay + (dy > 0 ? -10 : 20), "text-anchor": dx > 0 ? "end" : "start" }, over, T.toHome(homeName));
      }
    }
    const order = list.map((s, i) => [s, i]).sort((a, b) => (a[0] === self.sel) - (b[0] === self.sel));
    [...order].reverse().forEach(([s, i]) => {
      const [x, y] = pinXY[i]; const nm = P[s].name; const L = place(x, y, nm.length * 6.6 + 4);
      if (L) { const t = svgEl("text", { class: "lbl", x: L[0], y: L[1], "text-anchor": L[2] }, over, nm); t.addEventListener("click", () => self.onPick(s)); }
    });
    order.forEach(([s, i]) => {
      const [x, y] = pinXY[i]; const g = svgEl("g", { class: "mk" + (P[s].food ? " food" : "") + (s === self.sel ? " sel" : ""), transform: `translate(${x},${y})` }, over);
      svgEl("circle", { r: 12 }, g); svgEl("text", { class: "n" }, g, i + 1); svgEl("title", {}, g, P[s].name); g.addEventListener("click", () => self.onPick(s));
    });
  };
  svg.addEventListener("wheel", e => { e.preventDefault(); const r = svg.getBoundingClientRect(); self.zoomBy(Math.pow(1.0018, -e.deltaY), e.clientX - r.left, e.clientY - r.top, 0); }, { passive: false });
  const ptrs = new Map(); let last = null, pinch = null;
  svg.addEventListener("pointerdown", e => { if (e.target.closest(".mk,.lbl")) return; svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: self.T.k }; } });
  svg.addEventListener("pointermove", e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2 && pinch) {
      const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const r = svg.getBoundingClientRect(); const cx = (a[0] + b[0]) / 2 - r.left, cy = (a[1] + b[1]) / 2 - r.top;
      const k = Math.max(.6, Math.min(3000, pinch.k * d / pinch.d)); const f = k / self.T.k; self.T = { k, x: cx - (cx - self.T.x) * f, y: cy - (cy - self.T.y) * f }; self.apply();
    } else if (ptrs.size === 1 && last) { self.T.x += e.clientX - last[0]; self.T.y += e.clientY - last[1]; last = [e.clientX, e.clientY]; self.apply(); }
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; last = ptrs.size ? [...ptrs.values()][0] : null; };
  svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
  return self;
}
