/* Route map: a pan/zoom SVG of bus or train routes from the trip file (routeMaps[]).
   Each route is a coloured line through named stops; tap a plate to highlight it and list its stops. */
function RouteMap(host, M, esc) {
  const all = { ...M.stops, ...(M.sights || {}) };
  const keys = Object.keys(all);
  const lats = keys.map(k => all[k].lat), lons = keys.map(k => all[k].lon);
  const lat0 = Math.max(...lats) + 0.004, lon0 = Math.min(...lons) - 0.006;
  const KX = 111320 * Math.cos(lat0 * Math.PI / 180);
  const X = lo => (lo - lon0) * KX, Y = la => (lat0 - la) * 111000;
  const pt = k => [X(all[k].lon), Y(all[k].lat)];
  const pl = a => a.map(([la, lo]) => X(lo).toFixed(0) + "," + Y(la).toFixed(0)).join(" ");
  let sel = null, selHop = null, vb = { x: 0, y: 0, w: 3000, h: 3000 };

  host.innerHTML = `
    <div class="rmap" id="rmw"><svg role="img" aria-label="${esc(M.title || "Route map")}"></svg>
      <div class="zoom"><button type="button" data-z="in" aria-label="${T.zoomIn}">+</button><button type="button" data-z="out" aria-label="${T.zoomOut}">−</button><button type="button" data-z="fit" aria-label="${T.fitAll}">⤢</button></div></div>
    <div class="plates"></div>
    <div class="card rpanel"></div>
    ${M.hops && M.hops.length ? `<div class="sect"><h3>${esc(M.hopsTitle || "")}</h3><div class="hops"></div></div>` : ""}
    ${M.tips && M.tips.length ? `<div class="sect"><h3>${esc(M.tipsTitle || "")}</h3><div class="card"><ul class="tips">${M.tips.map(t => `<li>${t}</li>`).join("")}</ul></div></div>` : ""}
    ${(M.notes || []).map(n => `<p class="mapnote">${n}</p>`).join("")}`;
  const svg = host.querySelector("svg"), box = host.querySelector(".rmap");

  function draw() {
    const k = vb.w / (svg.clientWidth || 400), fs = 13 * k, sw = k;
    svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    let h = `<rect x="-5000" y="-5000" width="20000" height="20000" fill="var(--land)"/>`;
    (M.water || []).forEach(w => { h += `<polyline points="${pl(w.pts)}" fill="none" stroke="var(--water)" stroke-width="${Math.max(70, 9 * k)}" stroke-linecap="round"/>`; });
    (M.roads || []).forEach(r => { h += `<polyline points="${pl(r.pts)}" fill="none" stroke="var(--road)" stroke-width="${Math.max(28, 6 * k)}" stroke-linecap="round" stroke-linejoin="round"/>`; });
    if (k < 4) (M.roads || []).forEach(r => {
      const [la, lo] = r.pts[0], v = r.pts.length > 1 && r.pts[0][0] !== r.pts[1][0]; const x = X(lo), y = Y(la);
      h += `<text x="${v ? x + 6 * k : x + 40 * k}" y="${v ? y + 80 * k : y - 8 * k}" font-size="${11 * k}" fill="var(--muted)" stroke-width="${3 * k}" ${v ? `transform="rotate(90 ${x + 6 * k} ${y + 80 * k})"` : ""}>${esc(r.name)}</text>`;
    });
    (M.water || []).forEach(w => { if (!w.name || k > 4) return; const m = w.pts[Math.floor(w.pts.length / 2)]; h += `<text x="${X(m[1]) + 40 * k}" y="${Y(m[0])}" font-size="${11 * k}" fill="var(--muted)" stroke-width="${3 * k}">${esc(w.name)}</text>`; });
    const order = M.routes.filter(r => r.id !== sel).concat(M.routes.filter(r => r.id === sel));
    order.forEach(r => {
      const on = !sel || sel === r.id; const p = r.stops.filter(s => all[s]).map(pt).map(a => a.map(n => n.toFixed(0)).join(",")).join(" ");
      h += `<polyline class="${sel === r.id ? "rsel" : ""}" points="${p}" fill="none" stroke="${r.color}" stroke-opacity="${on ? 1 : .18}" stroke-width="${(sel === r.id ? 7 : 4.5) * sw}" stroke-linecap="round" stroke-linejoin="round" ${r.dash ? `stroke-dasharray="${r.dash.split(" ").map(n => n * sw).join(" ")}"` : ""}/>`;
    });
    const selR = sel && M.routes.find(r => r.id === sel);
    const shown = new Set(selR ? selR.stops : Object.keys(M.stops));
    Object.entries(M.stops).forEach(([id, s]) => {
      if (s.hidden && !(selR && selR.stops.includes(id))) return;
      const [x, y] = pt(id), on = shown.has(id);
      h += `<circle cx="${x}" cy="${y}" r="${(on ? 6 : 4) * sw}" fill="var(--card)" stroke="var(--ink)" stroke-opacity="${on ? 1 : .3}" stroke-width="${2 * sw}"/>`;
      const o = s.label || [9, -7, "start"];
      if ((on && (sel || s.major)) || k < 2.2) h += `<text x="${x + o[0] * k}" y="${y + o[1] * k}" text-anchor="${o[2] || "start"}" font-size="${fs}" stroke-width="${3 * k}" fill="var(--ink)" font-weight="700" opacity="${on ? 1 : .45}">${esc(s.name)}</text>`;
    });
    Object.entries(M.sights || {}).forEach(([id, s]) => {
      const [x, y] = pt(id);
      h += `<rect x="${x - 6 * k}" y="${y - 6 * k}" width="${12 * k}" height="${12 * k}" transform="rotate(45 ${x} ${y})" fill="#f2b705" stroke="var(--ink)" stroke-width="${1.5 * sw}"/>`;
      const o = s.label || [10, 16]; h += `<text x="${x + o[0] * k}" y="${y + o[1] * k}" text-anchor="${o[2] || "start"}" font-size="${fs}" stroke-width="${3 * k}" fill="var(--ink)" font-style="italic">${esc(s.name)}</text>`;
    });
    if (M.here && all[M.here]) {
      const g = pt(M.here);
      h += `<circle cx="${g[0]}" cy="${g[1]}" r="${11 * sw}" fill="none" stroke="#d43a3f" stroke-width="${3 * sw}"/><text x="${g[0] - 14 * k}" y="${g[1] + 30 * k}" text-anchor="end" font-size="${fs}" stroke-width="${3 * k}" fill="#d43a3f" font-weight="700">${esc(M.hereLabel || "")}</text>`;
    }
    svg.innerHTML = h;
  }
  function zoom(f, cx, cy) {
    const r = svg.getBoundingClientRect(); cx ??= r.width / 2; cy ??= r.height / 2;
    const px = vb.x + cx / r.width * vb.w, py = vb.y + cy / r.height * vb.h;
    const w = Math.min(12000, Math.max(300, vb.w * f)), s = w / vb.w; vb = { x: px - (px - vb.x) * s, y: py - (py - vb.y) * s, w, h: vb.h * s }; draw();
  }
  function fit(ks) {
    ks = ks.filter(k => all[k]); if (!ks.length) ks = keys;
    const ps = ks.map(pt), xs = ps.map(p => p[0]), ys = ps.map(p => p[1]); const r = svg.clientWidth / svg.clientHeight || 1;
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = 200;
    let w = Math.max(x1 - x0 + 2 * pad, 700), h = Math.max(y1 - y0 + 2 * pad, 700);
    if (w / h < r) w = h * r; else h = w / r; vb = { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h }; draw();
  }
  const HOME = M.home && M.home.length ? M.home : keys;
  host.querySelector('[data-z="in"]').onclick = () => zoom(.7);
  host.querySelector('[data-z="out"]').onclick = () => zoom(1.4);
  host.querySelector('[data-z="fit"]').onclick = () => { sel = null; selHop = null; ui(); fit(HOME); };
  svg.addEventListener("wheel", e => { e.preventDefault(); const r = svg.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.15 : .87, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  const ptrs = new Map(); let pinch = 0;
  svg.addEventListener("pointerdown", e => { svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); });
  svg.addEventListener("pointermove", e => {
    if (!ptrs.has(e.pointerId)) return; const o = ptrs.get(e.pointerId); const r = svg.getBoundingClientRect();
    if (ptrs.size === 1) { vb.x -= (e.clientX - o[0]) / r.width * vb.w; vb.y -= (e.clientY - o[1]) / r.height * vb.h; ptrs.set(e.pointerId, [e.clientX, e.clientY]); draw(); }
    else { ptrs.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; }
  });
  ["pointerup", "pointercancel"].forEach(t => svg.addEventListener(t, e => { ptrs.delete(e.pointerId); pinch = 0; }));
  const gm = k => `https://www.google.com/maps/search/?api=1&query=${all[k].lat},${all[k].lon}`;
  function ui() {
    host.querySelector(".plates").innerHTML = M.routes.map(r => `<button type="button" class="pl" data-r="${esc(r.id)}" aria-pressed="${sel === r.id}"><span class="num ${esc(r.style || "")}" style="${r.style ? "" : `background:${r.color}`}">${esc(r.name)}</span>${esc(r.label || "")}</button>`).join("");
    const r = M.routes.find(x => x.id === sel);
    host.querySelector(".rpanel").innerHTML = r ? `<h2 class="h2" style="font-size:20px"><span class="num ${esc(r.style || "")}" style="vertical-align:middle;margin-right:8px;${r.style ? "" : `background:${r.color}`}">${esc(r.name)}</span>${esc(r.label || "")}</h2>${r.numbers ? `<p><b>${T.stopsLbl}</b> ${esc(r.numbers)}</p>` : ""}<p>${r.desc || ""}</p>
      <ol class="stops" style="--c:${r.color}">${r.stops.filter(k => all[k]).map(k => `<li><span class="dot"></span><span>${esc(all[k].name)} ${all[k].ja ? `<span class="ja" lang="ja">${esc(all[k].ja)}</span>` : ""}</span><a class="go" href="${gm(k)}" target="_blank" rel="noopener">${T.maps2}</a></li>`).join("")}</ol>`
      : `<h2 class="h2" style="font-size:20px">${T.tapPlate}</h2>${M.defaultText || ""}`;
    const hops = host.querySelector(".hops");
    if (hops) hops.innerHTML = M.hops.map((s, i) => `<button type="button" class="hop" data-h="${i}" aria-pressed="${selHop === i}"><span class="t">${esc(s.time || "")}</span><span><b>${esc(s.title)}</b>${s.text || ""}${s.alt ? `<small>${s.alt}</small>` : ""}</span></button>`).join("");
  }
  host.addEventListener("click", e => {
    const p = e.target.closest("[data-r]"), h = e.target.closest("[data-h]");
    if (p) { sel = sel === p.dataset.r ? null : p.dataset.r; selHop = null; ui(); sel ? fit(M.routes.find(r => r.id === sel).stops) : draw(); }
    if (h) { const i = +h.dataset.h; selHop = i; sel = M.hops[i].route; ui(); const r = M.routes.find(r => r.id === sel); if (r) fit(r.stops); box.scrollIntoView({ behavior: "smooth", block: "start" }); }
  });
  const ro = new ResizeObserver(() => { const r = svg.clientWidth / svg.clientHeight; if (r) { const cy = vb.y + vb.h / 2; vb.h = vb.w / r; vb.y = cy - vb.h / 2; draw(); } });
  ro.observe(svg);
  ui(); requestAnimationFrame(() => fit(HOME));
  return { destroy() { ro.disconnect(); } };
}
