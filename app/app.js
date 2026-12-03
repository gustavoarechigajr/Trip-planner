/* Trip Planner: a small offline app. Views are rendered from the active trip file. */
(function () {
  const $ = s => document.querySelector(s);
  const main = $("#main");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Trip files may carry a little formatting (bold, links, Japanese highlights). Anything else is stripped. */
  const OK_TAGS = new Set(["B", "STRONG", "I", "EM", "SPAN", "A", "BR", "SMALL", "UL", "OL", "LI", "P", "SUP", "SUB"]);
  function rich(html) {
    if (html == null) return "";
    const tpl = document.createElement("template"); tpl.innerHTML = String(html);
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 1) {
          if (!OK_TAGS.has(n.tagName)) { n.replaceWith(...(["SCRIPT", "STYLE", "IFRAME", "OBJECT"].includes(n.tagName) ? [] : n.childNodes)); return; }
          [...n.attributes].forEach(a => {
            const v = a.value.trim();
            if (a.name === "href" && /^(https?:|mailto:|tel:|#)/i.test(v)) return;
            if (["class", "lang", "title"].includes(a.name)) return;
            n.removeAttribute(a.name);
          });
          if (n.tagName === "A") { n.setAttribute("target", "_blank"); n.setAttribute("rel", "noopener"); }
          walk(n);
        }
      });
    };
    walk(tpl.content);
    return tpl.innerHTML;
  }
  const toast = msg => { const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); };
  const safeColor = c => /^(#[0-9a-f]{3,8}|[a-z]+|rgb\([\d,\s.%]+\))$/i.test(String(c || "")) ? c : "#777";

  /* ---------- time helpers (in the trip's time zone) ---------- */
  function nowIn(tz) {
    try {
      const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz || undefined, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
      const g = t => p.find(x => x.type === t).value;
      return { date: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}` };
    } catch { const d = new Date(); return { date: d.toISOString().slice(0, 10), time: d.toTimeString().slice(0, 5) }; }
  }
  const dayNum = iso => Date.parse(iso + "T00:00:00Z") / 864e5;
  const tmin = s => { const m = String(s || "").match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };

  /* ---------- shell ---------- */
  let trip = null, cleanup = null;
  function loadTrip() { trip = Store.active(); if (trip) TripGeo.setup(trip); }
  function header(title, sub, backHref) {
    $("#title").innerHTML = esc(title) + (sub ? `<span lang="ja">${esc(sub)}</span>` : "");
    $("#back").hidden = !backHref; $("#back").onclick = () => { location.hash = backHref; };
    document.title = title ? `${title} · Trip Planner` : "Trip Planner";
  }
  function navActive(tab) {
    document.querySelectorAll("nav.bottom a").forEach(a => a.setAttribute("aria-current", a.dataset.tab === tab ? "page" : "false"));
  }
  function renderNav() {
    const ic = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const tabs = [
      ["today", ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'), T.today],
      ["days", ic('<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>'), T.plan],
      ["go", ic('<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l-2-4M15 21l2-4"/><circle cx="9" cy="14" r=".5"/><circle cx="15" cy="14" r=".5"/>'), T.go],
      ["info", ic('<path d="M4 7h16M4 12h16M4 17h10"/>'), T.info],
      ["trips", ic('<path d="M3 7h18v13H3zM8 7V4h8v3"/>'), T.trips]];
    $("nav.bottom").innerHTML = tabs.map(([k, i, l]) => `<a href="#/${k}" data-tab="${k}">${i}<span>${esc(l)}</span></a>`).join("");
  }
  function netBadge() { $("#net").hidden = navigator.onLine; $("#net").textContent = T.offline; }
  addEventListener("online", netBadge); addEventListener("offline", netBadge);

  /* ---------- routing ---------- */
  function route() {
    if (cleanup) { cleanup(); cleanup = null; }
    loadTrip();
    const parts = (location.hash.replace(/^#\/?/, "") || "today").split("/").map(decodeURIComponent);
    const [view, arg] = parts;
    window.scrollTo(0, 0);
    if (!trip && view !== "trips") return viewWelcome();
    const V = { today: viewToday, days: viewDays, go: viewGo, guide: viewGuide, routemap: viewRouteMap, info: viewInfo, list: viewList, costs: viewCosts, trips: viewTrips };
    (V[view] || viewToday)(arg);
  }
  addEventListener("hashchange", route);

  /* ---------- welcome (no trip yet) ---------- */
  function viewWelcome() {
    header("Trip Planner"); navActive("today");
    main.innerHTML = `<div class="empty"><div class="hero-ic" aria-hidden="true"><svg viewBox="0 0 512 512" width="88" height="88"><rect width="512" height="512" rx="112" fill="#C8442F"/><g fill="#fff"><rect x="96" y="128" width="320" height="34" rx="12"/><rect x="128" y="186" width="256" height="26" rx="8"/><rect x="152" y="160" width="34" height="250" rx="10"/><rect x="326" y="160" width="34" height="250" rx="10"/></g></svg></div><h2>${T.noTrip}</h2><p class="muted" style="max-width:34em;margin:0 auto">${T.welcome}</p>
      <div class="btns" style="justify-content:center">${importButtons()}</div></div>${importExtras()}`;
    wireImport();
  }

  /* ---------- today ---------- */
  function currentDay() {
    const n = nowIn(trip.timezone); const days = trip.days || [];
    return { now: n, day: days.find(d => d.date === n.date) || null };
  }
  function countdown() {
    const n = nowIn(trip.timezone); if (!trip.start) return "";
    const days = trip.days || []; const total = trip.end ? dayNum(trip.end) - dayNum(trip.start) + 1 : days.length;
    if (n.date < trip.start) { const ms = Date.parse(trip.start + "T" + ((days[0] && days[0].events && days[0].events[0] && /^\d\d:\d\d/.test(days[0].events[0].time)) ? days[0].events[0].time : "08:00") + ":00") - Date.now(); const d = Math.max(0, Math.floor(ms / 864e5)), h = Math.max(0, Math.floor(ms % 864e5 / 36e5)); return T.leavingIn(d, h); }
    if (!trip.end || n.date <= trip.end) return T.tripDay(dayNum(n.date) - dayNum(trip.start) + 1, total);
    return T.welcomeHome;
  }
  function viewToday() {
    header(T.today); navActive("today");
    const { now, day } = currentDay();
    const days = trip.days || [];
    let target = day, label = T.today;
    if (!target) { target = now.date < (trip.start || "") ? days[0] : null; }
    const cd = countdown();
    let h = `<div class="today"><div class="hero"><div class="hero-k" lang="ja" aria-hidden="true">${esc(trip.titleLocal || "")}</div><h2>${esc(trip.title)}</h2>${trip.subtitle ? `<p>${esc(trip.subtitle)}</p>` : ""}${cd ? `<span class="cd">${cd}</span>` : ""}</div>`;
    if (target) {
      const nowM = target === day ? tmin(now.time) : -1;
      const evs = target.events || [];
      let idx = evs.findIndex(e => { const m = tmin(e.time); return m != null && m >= nowM; });
      // keep showing the current item if the next one hasn't started yet
      if (idx > 0) { const prev = evs[idx - 1]; if (tmin(prev.time) != null && nowM - tmin(prev.time) < 60) idx = idx - 1; }
      if (idx < 0) idx = target === day ? -1 : 0;
      h += `<div class="sect"><div class="dtitle"><div class="when">${esc(target.label || target.date || "")}${target === day ? " · " + T.today : ""}</div><h2>${esc(target.title || "")}</h2><p>${rich(target.summary)}</p>${wxHTML(target)}</div></div>`;
      if (idx >= 0) {
        const e = evs[idx];
        h += `<div class="sect"><h3>${T.nextUp}</h3><div class="card next"><div class="t">${esc(e.time)}</div><div class="ttl">${esc(e.title)}</div>${e.note ? `<div class="muted" style="font-size:15px">${rich(e.note)}</div>` : ""}${e.flight ? `<div class="flight">${esc(e.flight)}</div>` : ""}
          ${TripGeo.has(e.place) ? `<div class="btns"><a class="btn" href="${esc(TripGeo.mapURL(e.place))}" target="_blank" rel="noopener">${T.mapLink}</a>${TripGeo.getHere(target, e.place) ? `<a class="btn pri" href="${esc(TripGeo.getHere(target, e.place))}" target="_blank" rel="noopener">${T.getHere}</a>` : ""}</div>` : ""}</div></div>`;
        const rest = evs.slice(idx + 1);
        if (rest.length) h += `<div class="sect"><h3>${T.laterToday}</h3><ol class="sched">${rest.map(e => `<li><div class="t">${esc(e.time)}</div><div class="what"><div><div class="ttl">${esc(e.title)}</div></div></div></li>`).join("")}</ol></div>`;
      }
      if (target.alert) h += `<div class="alert">${rich(target.alert)}</div>`;
      h += `<div class="btns"><a class="btn pri" href="#/days/${encodeURIComponent(target.id)}">${T.openDay} →</a></div>`;
    }
    // shortcuts
    const tiles = [];
    const todaysGuides = (trip.guides || []).filter(g => (g.days || []).some(d => d.date === now.date));
    todaysGuides.forEach(g => tiles.push([`#/guide/${encodeURIComponent(g.id)}`, "🚉", g.title, ""]));
    (trip.routeMaps || []).forEach(m => tiles.push([`#/routemap/${encodeURIComponent(m.id)}`, "🚌", m.title, ""]));
    if (trip.info && trip.info.address) tiles.push(["#/info", "🏠", trip.info.addressTitle || T.stay, trip.info.address]);
    (trip.lists || []).forEach(l => tiles.push([`#/list/${encodeURIComponent(l.id)}`, "🍜", l.title, ""]));
    if (transitTools().length) transitTools().forEach(t => tiles.push([t.href, "🚆", t.title, t.sub]));
    if (tiles.length) h += `<div class="sect"><div class="tiles">${tiles.map(([href, i, b, s]) => `<a class="tile" href="${esc(href)}"><i aria-hidden="true">${i}</i><b>${esc(b)}</b>${s ? `<small>${esc(s)}</small>` : ""}</a>`).join("")}</div></div>`;
    main.innerHTML = h + `</div>`;
  }
  function wxHTML(d) {
    if (!d.weather) return "";
    const w = d.weather;
    return `<div class="wx${w.wet ? " wet" : ""}">${w.wet ? "☂" : "☀"} ${esc(w.text || "")}${w.temp ? ` · <b>${esc(w.temp)}</b>` : ""}</div>`;
  }

  /* ---------- days ---------- */
  function viewDays(id) {
    header(trip.title, trip.titleLocal); navActive("days");
    const days = trip.days || [];
    if (!days.length) { main.innerHTML = `<p class="muted">—</p>`; return; }
    const { now, day: today } = currentDay();
    const cur = days.find(d => d.id === id) || today || (now.date < (trip.start || "") ? days[0] : days[days.length - 1]);
    const G = TripGeo; const list = G.stops(cur);
    const hasMap = list.length > 0;
    main.innerHTML = `
      <nav class="days" id="dayNav" aria-label="${T.plan}">${days.map(d => `<a class="day${today === d ? " is-today" : ""}" href="#/days/${encodeURIComponent(d.id)}" aria-current="${d === cur}"><small>${esc(d.label || d.date || "")}</small><span>${esc(d.short || d.title || "")}</span></a>`).join("")}</nav>
      <div class="daygrid">
        <div>
          <div class="dtitle"><div class="when">${T.day} ${days.indexOf(cur) + 1} · ${esc(cur.label || cur.date || "")}</div><h2>${esc(cur.title || "")}</h2><p>${rich(cur.summary)}</p>${wxHTML(cur)}</div>
          <ol class="sched" id="sched">${schedHTML(cur, cur === today ? tmin(now.time) : null)}</ol>
          ${cur.alert ? `<div class="alert">${rich(cur.alert)}</div>` : ""}
        </div>
        ${hasMap ? `<div class="mapcard">
          <div class="mapbox"><svg class="map" id="map" role="img" aria-label="Map"></svg>
            <div class="zoom"><button type="button" id="zin" aria-label="${T.zoomIn}">+</button><button type="button" id="zout" aria-label="${T.zoomOut}">−</button><button type="button" id="zfit" aria-label="${T.fitAll}">⤢</button></div></div>
          <div class="legs">${legsHTML(cur)}</div>
          <div class="mapnote">${esc(T.mapNote(G.startOf(cur) ? (G.startOf(cur) === G.homeKey() ? (trip.homeLabel || G.P[G.startOf(cur)].name) : G.P[G.startOf(cur)].name) : ""))}</div>
        </div>` : ""}
      </div>`;
    const sel = document.querySelector("#dayNav [aria-current=true]"); if (sel) sel.scrollIntoView({ inline: "center", block: "nearest" });
    if (!hasMap) return;
    const M = MapView($("#map"), { onPick: s => pick(s, true) });
    function pick(s, fromMap) {
      M.sel = s; document.querySelectorAll("#sched li").forEach(li => li.classList.toggle("sel", li.dataset.p === s));
      if (fromMap) { const li = document.querySelector(`#sched li[data-p="${CSS.escape(s)}"]`); if (li) li.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
      else $("#map").scrollIntoView({ block: "nearest", behavior: "smooth" });
      M.focus(s);
    }
    $("#sched").addEventListener("click", e => { const b = e.target.closest("button[data-p]"); if (b) pick(b.dataset.p, false); });
    $("#zin").onclick = () => M.zoomBy(1.6); $("#zout").onclick = () => M.zoomBy(1 / 1.6); $("#zfit").onclick = () => { M.sel = null; M.view(); };
    M.size(); M.setDay(cur, 0);
    const onR = () => { M.size(); M.view(0); }; addEventListener("resize", onR);
    cleanup = () => removeEventListener("resize", onR);
  }
  function schedHTML(day, nowM) {
    const G = TripGeo, list = G.stops(day), seen = new Set(), home = G.homeKey();
    let nowIdx = -1;
    if (nowM != null) (day.events || []).forEach((e, i) => { const m = tmin(e.time); if (m != null && m <= nowM) nowIdx = i; });
    return (day.events || []).map((e, i) => {
      const p = G.has(e.place) ? e.place : null;
      let pin = "";
      if (p && p === home) pin = `<span class="pin home" aria-hidden="true">⌂</span>`;
      else if (p) pin = `<button type="button" class="pin${G.P[p].food ? " food" : ""}" data-p="${esc(p)}" aria-label="${esc(T.showOnMap(G.P[p].name))}">${list.indexOf(p) + 1}</button>`;
      let link = p && p !== home ? ` <a href="${esc(G.mapURL(p))}" target="_blank" rel="noopener">${T.mapLink}</a>` : "";
      if (p && p !== home && !seen.has(p)) { seen.add(p); const gh = G.getHere(day, p); if (gh) link += ` · <a href="${esc(gh)}" target="_blank" rel="noopener">${T.getHere}</a>`; }
      return `<li data-p="${esc(p || "")}"${i === nowIdx ? ' class="now"' : ""}><div class="t">${esc(e.time || "")}</div><div class="what">${pin}<div><div class="ttl">${esc(e.title)}</div>${e.note || link ? `<div class="note">${rich(e.note)}${link}</div>` : ""}${e.flight ? `<div class="flight">${esc(e.flight)}</div>` : ""}</div></div></li>`;
    }).join("");
  }
  function legsHTML(day) {
    const G = TripGeo, L = G.legs(day); if (!L.length) return "";
    const nm = k => G.P[k].name;
    return `<div class="lh">${T.legsHead}</div>` + L.map((l, i) => {
      const a = nm(l.pts[0]), b = nm(l.pts[l.pts.length - 1]);
      const sub = l.mode === "transit" ? T.transit : T.walking(l.pts.length, l.pts.length > 2 ? l.pts.slice(1, -1).map(nm).join(", ") : "");
      return `<a class="leg ${l.mode === "walking" ? "walk" : ""}" href="${esc(l.url)}" target="_blank" rel="noopener"><span class="ic" aria-hidden="true">${l.mode === "transit" ? "🚆" : "🚶"}</span><span><b>${i + 1}. ${esc(a === b ? `${a} → ${nm(l.pts[1])} → ${T.back}` : `${a} → ${b}`)}</b><small>${esc(sub)}</small></span><span class="go">${T.open}</span></a>`;
    }).join("");
  }

  /* ---------- getting around ---------- */
  function transitTools() {
    const out = []; const tr = trip.transit || {};
    if (tr.tokyo) out.push({ href: "tools/tokyo-transit/", title: T.tokyoTransit, sub: T.tokyoTransitSub });
    return out;
  }
  function viewGo() {
    header(trip.title, trip.titleLocal); navActive("go");
    const g = trip.guides || [], m = trip.routeMaps || [], t = transitTools();
    let h = "";
    if (t.length) h += `<div class="sect"><h3>${T.transitTools}</h3><div class="tiles">${t.map(x => `<a class="tile" href="${x.href}"><i aria-hidden="true">🚆</i><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></a>`).join("")}</div></div>`;
    if (g.length) h += `<div class="sect"><h3>${T.guides}</h3><div class="tiles">${g.map(x => `<a class="tile" href="#/guide/${encodeURIComponent(x.id)}"><i aria-hidden="true">🚉</i><b>${esc(x.title)}</b><small>${esc((x.days || []).map(d => d.label).join(" · "))}</small></a>`).join("")}</div></div>`;
    if (m.length) h += `<div class="sect"><h3>${T.maps}</h3><div class="tiles">${m.map(x => `<a class="tile" href="#/routemap/${encodeURIComponent(x.id)}"><i aria-hidden="true">🚌</i><b>${esc(x.title)}</b><small>${esc(String(x.intro || "").replace(/<[^>]+>/g, ""))}</small></a>`).join("")}</div></div>`;
    if (!h) h = `<p class="muted">—</p>`;
    main.innerHTML = h;
  }
  function viewGuide(id) {
    const g = (trip.guides || []).find(x => x.id === id); if (!g) return viewGo();
    header(g.title, "", "#/go"); navActive("go");
    const { now } = currentDay();
    let di = Math.max(0, (g.days || []).findIndex(d => d.date === now.date));
    const board = (b, c) => b ? `<div class="board"><div class="k" lang="ja">${esc(b[0])}</div><div class="r">${esc(b[1])}</div><div class="bar" style="background:${safeColor(c)}"><span>${esc(b[2] || "")}</span><span>${esc(b[3] || "")}</span></div></div>` : "";
    const leg = (l, i) => `<details class="sleg"${i === 0 ? " open" : ""}><summary><span class="stripe" style="background:${safeColor(l.color)}"></span><span class="time">${esc(l.time || "")}</span><span><div class="lt">${esc(l.title)}</div><div class="ll">${esc(l.line || "")}</div></span></summary>${board(l.board, l.color)}${l.showDriver ? `<div class="driver" lang="ja">${rich(l.showDriver)}</div>` : ""}<ol>${(l.steps || []).map(x => `<li>${rich(x)}</li>`).join("")}</ol>${l.note ? `<div class="note">${rich(l.note)}</div>` : ""}${l.links && l.links.length ? `<div class="photos">${l.links.map(([a, h]) => `<a href="${esc(/^https?:/.test(h) ? h : "#")}" target="_blank" rel="noopener">${esc(a)}</a>`).join("")}</div>` : ""}</details>`;
    const draw = () => {
      main.innerHTML = `<p class="muted">${rich(g.intro)}</p>${g.days.length > 1 ? `<div class="seg">${g.days.map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${i === di}">${esc(d.label)}</button>`).join("")}</div>` : ""}
        <div>${(g.days[di].legs || []).map(leg).join("")}</div>${g.footer ? `<p class="mapnote">${rich(g.footer)}</p>` : ""}`;
      main.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { di = +b.dataset.d; draw(); });
    };
    draw();
  }
  function viewRouteMap(id) {
    const m = (trip.routeMaps || []).find(x => x.id === id); if (!m) return viewGo();
    header(m.title, "", "#/go"); navActive("go");
    main.innerHTML = `<p class="muted" style="margin-top:0">${rich(m.intro)}</p><div id="rm"></div>`;
    const r = RouteMap($("#rm"), m, esc);
    cleanup = () => r.destroy();
  }

  /* ---------- info, lists, costs ---------- */
  function viewInfo() {
    header(trip.title, trip.titleLocal); navActive("info");
    const inf = trip.info || {}; let h = "";
    const tiles = [];
    if (trip.costs) tiles.push(["#/costs", "💴", T.costs]);
    (trip.lists || []).forEach(l => tiles.push([`#/list/${encodeURIComponent(l.id)}`, "🍜", l.title]));
    if (tiles.length) h += `<div class="tiles" style="margin-bottom:6px">${tiles.map(([a, i, b]) => `<a class="tile" href="${a}"><i aria-hidden="true">${i}</i><b>${esc(b)}</b></a>`).join("")}</div>`;
    if (inf.address || (inf.facts && inf.facts.length)) {
      h += `<div class="sect"><h3>${esc(inf.addressTitle || T.stay)}</h3><div class="card">${inf.address ? `<div class="addr" id="addr" lang="ja">${esc(inf.address)}</div><button type="button" class="btn" id="copy" style="margin-top:8px">${T.copyAddr}</button>` : ""}
        ${inf.facts && inf.facts.length ? `<dl class="kv">${inf.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${rich(v)}</dd>`).join("")}</dl>` : ""}</div></div>`;
    }
    const todo = trip.todo || [];
    if (todo.length) {
      const st = Store.state(trip.id); const done = st.todo || {};
      h += `<div class="sect"><h3>${T.todo}</h3><div class="card"><ul class="todo">${todo.map((t, i) => { const k = t.id || t.title; return `<li class="${done[k] ? "done" : ""}"><label><input type="checkbox" data-todo="${esc(k)}"${done[k] ? " checked" : ""}>${t.tag ? `<span class="tg">${esc(t.tag)}</span>` : "<span></span>"}<div><strong>${esc(t.title)}</strong>${t.text ? `<p>${rich(t.text)}</p>` : ""}</div></label></li>`; }).join("")}</ul></div></div>`;
    }
    if (inf.weather && inf.weather.length) h += `<div class="sect"><h3>${esc(inf.weatherTitle || T.weather)}</h3><div class="card"><table>${inf.weather.map(w => `<tr><td style="white-space:nowrap">${esc(w.day)}</td><td>${esc(w.place)}</td><td>${esc(w.text)}</td></tr>`).join("")}</table>${inf.weatherNote ? `<p class="mapnote">${rich(inf.weatherNote)}</p>` : ""}</div></div>`;
    main.innerHTML = h || `<p class="muted">—</p>`;
    const c = $("#copy");
    if (c) c.onclick = async () => {
      try { await navigator.clipboard.writeText(inf.address); c.textContent = T.copied; }
      catch { const r = document.createRange(); r.selectNodeContents($("#addr")); getSelection().removeAllRanges(); getSelection().addRange(r); }
      setTimeout(() => c.textContent = T.copyAddr, 1800);
    };
    main.querySelectorAll("[data-todo]").forEach(cb => cb.onchange = () => {
      const st = Store.state(trip.id); st.todo = st.todo || {}; st.todo[cb.dataset.todo] = cb.checked; if (!cb.checked) delete st.todo[cb.dataset.todo];
      Store.setState(trip.id, st); cb.closest("li").classList.toggle("done", cb.checked);
    });
  }
  function viewList(id) {
    const l = (trip.lists || []).find(x => x.id === id); if (!l) return viewInfo();
    header(l.title, "", "#/info"); navActive("info");
    const card = it => {
      const href = it.url ? (/^https?:/.test(it.url) ? it.url : "#") : TripGeo.gq(it.q || it.name);
      return `<div class="fcard${it.pick ? " pick" : ""}"><div class="nm">${esc(it.name)}</div><div class="meta">${it.price ? `<span class="price">${esc(it.price)}</span>` : ""}${it.where ? `<span>${esc(it.where)}</span>` : ""}</div>${it.desc ? `<p>${rich(it.desc)}</p>` : ""}${it.hours ? `<p style="font-size:13px">${esc(it.hours)}</p>` : ""}<a href="${esc(href)}" target="_blank" rel="noopener">Google Maps ↗</a></div>`;
    };
    main.innerHTML = (l.sections || []).map((s, i) => `<section class="${i ? "sect" : ""}">${s.title ? `<h2 class="h2">${esc(s.title)}</h2>` : ""}${s.intro ? `<p class="intro">${rich(s.intro)}</p>` : ""}
      ${(s.groups || []).map(g => `<div class="fgroup">${g.name ? `<h3>${esc(g.name)}</h3>` : ""}<div class="fgrid">${(g.items || []).map(card).join("")}</div></div>`).join("")}
      ${s.sources ? `<p class="sources">${rich(s.sources)}</p>` : ""}</section>`).join("");
  }
  function viewCosts() {
    const C = trip.costs; if (!C) return viewInfo();
    header(T.costs, "", "#/info"); navActive("info");
    const st = Store.state(trip.id); const ov = st.costs || {};
    const loc = C.local || { code: "", symbol: "" }, home = C.home || loc;
    const fmt = (n, c) => n == null ? "—" : (c.symbol || "") + Math.round(n).toLocaleString(T.locale) + (c.suffix || (c.symbol ? "" : " " + (c.code || "")));
    const draw = () => {
      const rate = +(ov.rate ?? C.rate) || 0, people = +(ov.people ?? C.people ?? 1) || 1;
      const rows = (C.items || []).map((it, i) => {
        const amt = it.editable && ov["i" + i] != null ? +ov["i" + i] : it.amount;
        let tot = amt == null ? null : amt * (it.perPerson ? people : 1) * (it.perDay || 1) * (it.qty || 1);
        const inHome = tot == null ? null : it.currency === "local" ? tot * rate : tot;
        return { it, i, amt, tot, inHome };
      });
      const sum = f => rows.filter(f).reduce((s, r) => s + (r.inHome || 0), 0);
      const booked = sum(r => r.it.status === "booked"), est = sum(r => r.it.status !== "booked");
      main.innerHTML = `<div class="totals"><div class="tot"><small>${T.booked}</small><b>${fmt(booked, home)}</b></div><div class="tot"><small>${T.estimate}</small><b>${fmt(est, home)}</b></div><div class="tot"><small>${T.total}</small><b>${fmt(booked + est, home)}</b></div></div>
        <div class="card"><table>${rows.map(r => `<tr><td>${esc(r.it.label)}<span class="st ${esc(r.it.status || "estimate")}">${r.it.status === "booked" ? T.booked : r.it.status === "todo" ? T.notBooked : T.estimate}</span>${r.it.editable ? `<div style="margin-top:6px"><input type="number" min="0" step="any" inputmode="decimal" data-i="${r.i}" value="${r.amt ?? ""}" aria-label="${esc(r.it.label)}"> <span class="muted" style="font-size:13px">${esc(r.it.currency === "local" ? loc.code : home.code)}${r.it.perPerson ? " · " + T.perPersonDay : ""}</span></div>` : ""}</td>
          <td class="n">${r.tot == null ? `<span style="color:var(--warn)">${T.notBooked}</span>` : r.it.currency === "local" ? `${fmt(r.tot, loc)}<br><span class="muted">≈ ${fmt(r.inHome, home)}</span>` : fmt(r.tot, home)}</td></tr>`).join("")}
          <tr class="sum"><td>${T.total}</td><td class="n">${fmt(booked + est, home)}</td></tr></table>
          <div class="ctl"><label>${T.rate(esc(loc.code), esc(home.code))}<input type="number" min="0" step="any" inputmode="decimal" id="rate" value="${rate}"></label><label>${T.people}<input type="number" min="1" step="1" inputmode="numeric" id="ppl" value="${people}"></label></div>
          ${C.note ? `<p class="mapnote">${rich(C.note)}</p>` : ""}</div>`;
      const save = () => { st.costs = ov; Store.setState(trip.id, st); };
      const upd = (k, v) => { ov[k] = v; save(); const a = document.activeElement && document.activeElement.id || document.activeElement.dataset.i; draw(); const el = a && (document.getElementById(a) || main.querySelector(`[data-i="${a}"]`)); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch { } } };
      $("#rate").onchange = e => upd("rate", e.target.value);
      $("#ppl").onchange = e => upd("people", e.target.value);
      main.querySelectorAll("[data-i]").forEach(inp => inp.onchange = () => upd("i" + inp.dataset.i, inp.value));
    };
    draw();
  }

  /* ---------- trips: import / export ---------- */
  function importButtons() {
    return `<label class="btn pri" style="cursor:pointer">${T.importFile}<input type="file" id="file" hidden></label>
      <a class="btn" href="#" id="example">${T.tryExample}</a>`;
  }
  function importExtras() {
    return `<details class="card sect"><summary style="cursor:pointer;font-weight:600">${T.importPaste} · ${T.importUrl}</summary>
      <div style="margin-top:10px"><textarea id="paste" placeholder='{"format":"trip-planner/1", ...}'></textarea><div class="btns"><button type="button" class="btn" id="pasteGo">${T.importPaste}</button></div>
      <div class="btns"><input type="url" id="url" placeholder="https://…/my-trip.json" style="flex:1;min-width:200px"><button type="button" class="btn" id="urlGo">${T.importUrl}</button></div></div></details>`;
  }
  function afterImport(r) {
    if (!r.ok) { toast(T.importBad); return; }
    toast(r.result === "updated" ? T.replaced(r.trip.title) : T.importDone(r.trip.title));
    if (!localStorage.getItem("tp:lang") && r.trip.lang && STRINGS[r.trip.lang]) { setLang(r.trip.lang); renderNav(); }
    location.hash = "#/today"; route();
  }
  function wireImport() {
    const f = $("#file"); if (f) f.onchange = async () => { const file = f.files[0]; if (!file) return; afterImport(Store.importText(await file.text())); f.value = ""; };
    const ex = $("#example"); if (ex) ex.onclick = async e => { e.preventDefault(); try { const r = await fetch("samples/example-trip.json"); afterImport(Store.importText(await r.text())); } catch { toast(T.importBad); } };
    const pg = $("#pasteGo"); if (pg) pg.onclick = () => afterImport(Store.importText($("#paste").value));
    const ug = $("#urlGo"); if (ug) ug.onclick = async () => { try { const r = await fetch($("#url").value.trim()); afterImport(Store.importText(await r.text())); } catch { toast(T.importBad); } };
  }
  function download(name, text) {
    if (window.TripApp) { window.TripApp.saveFile(name, text); return; }  // Android app
    const blob = new Blob([text], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function viewTrips() {
    header(T.trips); navActive("trips");
    const list = Store.list(), act = Store.activeId();
    main.innerHTML = `<div class="sect" style="margin-top:0"><h3>${T.yourTrips}</h3>
      ${list.length ? `<div class="cards">${list.map(t => `<div class="card"><b style="font-size:17px">${esc(t.title)}</b><div class="muted" style="font-size:13.5px">${esc([t.start, t.end].filter(Boolean).join(" → "))}</div>
        <div class="btns">${t.id === act ? `<span class="pill">✓ ${T.active}</span>` : `<button type="button" class="btn pri" data-use="${esc(t.id)}">${T.use}</button>`}
        <button type="button" class="btn" data-exp="${esc(t.id)}">${T.exportTrip}</button>${navigator.canShare ? `<button type="button" class="btn" data-share="${esc(t.id)}">${T.share}</button>` : ""}
        <button type="button" class="btn danger" data-del="${esc(t.id)}">${T.del}</button></div></div>`).join("")}</div>` : `<p class="muted">${T.noTrip}</p>`}
      <p class="mapnote">${T.storage}</p></div>
      <div class="sect"><div class="btns">${importButtons()}</div>${importExtras()}</div>
      <div class="sect"><h3>${T.language}</h3><div class="seg" style="max-width:320px"><button type="button" data-lang="en" aria-pressed="${T.lang === "en"}">English</button><button type="button" data-lang="es" aria-pressed="${T.lang === "es"}">Español</button></div></div>
      <div class="sect"><h3>App</h3><p id="offl" class="muted" style="font-size:14px"></p><div class="btns"><button type="button" class="btn" id="upd">${T.appUpdate}</button><a class="btn" href="https://github.com/gustavoarechigajr/Trip-planner/blob/main/docs/trip-format.md" target="_blank" rel="noopener">${T.fileFormat}</a></div></div>`;
    wireImport();
    const fileName = id => (Store.get(id).title || "trip").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".trip.json";
    main.querySelectorAll("[data-use]").forEach(b => b.onclick = () => { Store.setActive(b.dataset.use); location.hash = "#/today"; });
    main.querySelectorAll("[data-exp]").forEach(b => b.onclick = () => download(fileName(b.dataset.exp), Store.exportJSON(b.dataset.exp)));
    main.querySelectorAll("[data-share]").forEach(b => b.onclick = async () => {
      const file = new File([Store.exportJSON(b.dataset.share)], fileName(b.dataset.share), { type: "application/json" });
      try { if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: file.name }); else download(file.name, await file.text()); } catch { }
    });
    main.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { const t = Store.get(b.dataset.del); if (confirm(T.confirmDel(t ? t.title : ""))) { Store.remove(b.dataset.del); route(); } });
    main.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => { setLang(b.dataset.lang); renderNav(); route(); });
    const offl = $("#offl");
    if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistration().then(r => { offl.textContent = r && r.active ? "✓ " + T.saveOffline : T.notOffline; });
    if (window.TripApp) { $("#upd").onclick = () => { location.href = "https://github.com/gustavoarechigajr/Trip-planner/releases/latest"; }; offl.textContent = "✓ " + T.saveOffline; return; }
    $("#upd").onclick = async () => {
      const r = "serviceWorker" in navigator && await navigator.serviceWorker.getRegistration();
      if (!r) { location.reload(); return; }
      await r.update();
      const w = r.installing || r.waiting;
      if (w) { toast(T.updated); w.postMessage("skipWaiting"); } else toast(T.upToDate);
    };
  }

  /* ---------- start ---------- */
  document.documentElement.lang = T.lang;
  renderNav(); netBadge(); route();
  window.tripImportText = text => afterImport(Store.importText(text));  // used by the Android app for opened/shared files
  if ("serviceWorker" in navigator && location.protocol !== "file:" && !window.TripApp) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js").catch(() => { });
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded || !hadController) return; reloaded = true; location.reload(); });
  }
  // open a trip shared as ?import=<url>
  const q = new URLSearchParams(location.search).get("import");
  if (q) fetch(q).then(r => r.text()).then(t => { history.replaceState(null, "", location.pathname + location.hash); afterImport(Store.importText(t)); }).catch(() => toast(T.importBad));
})();
