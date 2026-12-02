/* Trips are kept in localStorage on the device: nothing is sent anywhere. */
const Store = {
  list() { try { return JSON.parse(localStorage.getItem("tp:trips") || "[]"); } catch { return []; } },
  saveList(l) { localStorage.setItem("tp:trips", JSON.stringify(l)); },
  get(id) { try { return JSON.parse(localStorage.getItem("tp:trip:" + id)); } catch { return null; } },
  activeId() { const a = localStorage.getItem("tp:active"); const l = this.list(); return l.some(t => t.id === a) ? a : (l[0] && l[0].id) || null; },
  active() { const id = this.activeId(); return id ? this.get(id) : null; },
  setActive(id) { localStorage.setItem("tp:active", id); },
  validate(t) {
    if (!t || typeof t !== "object") return false;
    if (typeof t.format !== "string" || !t.format.startsWith("trip-planner/")) return false;
    if (!Array.isArray(t.days)) return false;
    t.places = t.places || {};
    return true;
  },
  /* returns "added" | "updated" */
  put(t) {
    if (!t.id) t.id = (t.title || "trip").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36);
    const l = this.list(); const i = l.findIndex(x => x.id === t.id);
    const meta = { id: t.id, title: t.title || "Trip", start: t.start || "", end: t.end || "", updated: new Date().toISOString() };
    localStorage.setItem("tp:trip:" + t.id, JSON.stringify(t));
    if (i >= 0) l[i] = meta; else l.push(meta);
    this.saveList(l); this.setActive(t.id);
    return i >= 0 ? "updated" : "added";
  },
  remove(id) {
    localStorage.removeItem("tp:trip:" + id); localStorage.removeItem("tp:state:" + id);
    this.saveList(this.list().filter(t => t.id !== id));
    if (localStorage.getItem("tp:active") === id) localStorage.removeItem("tp:active");
  },
  /* small per-trip state: ticked to-dos, cost inputs */
  state(id) { try { return JSON.parse(localStorage.getItem("tp:state:" + id) || "{}"); } catch { return {}; } },
  setState(id, s) { localStorage.setItem("tp:state:" + id, JSON.stringify(s)); },
  /* export includes the trip plus your ticks and edits, so a re-import restores everything */
  exportJSON(id) {
    const t = this.get(id); const s = this.state(id);
    if (Object.keys(s).length) t._state = s;
    return JSON.stringify(t, null, 1);
  },
  importText(text) {
    let t; try { t = JSON.parse(text); } catch { return { ok: false }; }
    if (!this.validate(t)) return { ok: false };
    const st = t._state; delete t._state;
    const r = this.put(t);
    if (st) this.setState(t.id, st);
    return { ok: true, trip: t, result: r };
  }
};
