"""Turn the standalone Tokyo transit map into the app's city tool.

usage: python3 scripts/import_tokyo_transit.py <tokyo-transit-map.html>

- Moves the rail network (NET) and coastline (LAND) into tools/tokyo-transit/network.js.
- Removes trip-specific bits (one person's home, their day plan) and reads them from the
  trip that is open in the app instead: its home becomes "Home", its places become
  searchable, and its days fill the "My plan" tab.
"""
import re, sys, pathlib

src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
out_dir = pathlib.Path(__file__).resolve().parent.parent / "tools" / "tokyo-transit"

def take(pattern, s, flags=re.M):
    m = re.search(pattern, s, flags)
    if not m:
        sys.exit(f"pattern not found: {pattern[:60]}")
    return m

land = take(r"^const LAND=.*;$", src).group(0)
net = take(r"^const NET=.*;$", src).group(0)
src = src.replace(land + "\n", "").replace(net + "\n", "")
(out_dir / "network.js").write_text("/* Tokyo rail network and coastline (public data). */\n" + land + "\n" + net + "\n", encoding="utf-8")

def sub(old, new, count=1, regex=False):
    global src
    if regex:
        src2, n = re.subn(old, new, src, count=count, flags=re.S)
    else:
        n = src.count(old)
        src2 = src.replace(old, new) if count == 0 else src.replace(old, new, count)
    if n == 0:
        sys.exit(f"not found: {old[:70]}")
    src = src2

# network file before the main script, plus a link back to the app
sub("<script>\n{", '<script src="network.js"></script>\n<script>\n{')
sub("<header>\n", '<header>\n  <a class="backapp" href="../../#/go">← Trip</a>\n')
sub("</style>", ".backapp{display:inline-block;margin-bottom:6px;font-weight:600;text-decoration:none;color:var(--torii)}\n</style>")
sub('aria-label="Center on the Airbnb"', 'aria-label="Center on home"')
# personal tips on the fares tab
sub(r"\s*<li>Shin-Ōkubo \(Yamanote, 2 min from the Airbnb\).*?</li>\s*<li>Taxi to the Airbnb:.*?</li>", "", regex=True)

# home + trip places from the open trip
TRIP_JS = r'''
/* ---- the trip open in the app (if any) ---- */
const TRIP=(()=>{try{const a=localStorage.getItem("tp:active")||(JSON.parse(localStorage.getItem("tp:trips")||"[]")[0]||{}).id;return a?JSON.parse(localStorage.getItem("tp:trip:"+a)):null}catch(e){return null}})();
const inArea=p=>p&&isFinite(p.lat)&&p.lat>34.9&&p.lat<36.2&&p.lon>138.3&&p.lon<140.4;
const TP=TRIP&&TRIP.places||{};
const HOME_P=TRIP&&inArea(TP[TRIP.home])?TP[TRIP.home]:null;
const HOME_N=HOME_P?(TRIP.homeLabel||HOME_P.name)+" (home)":"Tokyo Station (start)";
const HOME_SHORT=HOME_P?(TRIP.homeLabel||HOME_P.name):"Start";
'''
m = take(r"^const PLACES=\[\n \[\"[^\"]*\(home\)\"[^\]]*\],\n", src)
src = src.replace(m.group(0), TRIP_JS + 'const PLACES=[\n [HOME_N,HOME_P?HOME_P.lat:35.6812,HOME_P?HOME_P.lon:139.7671,HOME_P?"":"Tokyo",""],\n', 1)
# append trip places after the built-in landmarks
sub('].map(p=>({n:p[0],lat:p[1],lon:p[2],cx:findCx(p[3],p[1],p[2]),note:p[4]}));',
    '].concat(Object.entries(TP).filter(([k,p])=>k!==(TRIP&&TRIP.home)&&inArea(p)).map(([k,p])=>[p.name,p.lat,p.lon,"",""]))\n'
    ' .filter((p,i,a)=>a.findIndex(q=>q[0]===p[0])===i)\n'
    ' .map(p=>({n:p[0],lat:p[1],lon:p[2],cx:findCx(p[3],p[1],p[2]),note:p[4]}));')
sub(r'labels\.push\(\[p,"[^"]*",-1,12,600,"pl:0",1\]\)', 'labels.push([p,HOME_SHORT,-1,12,600,"pl:0",1])', regex=True)
sub(r'label:"[^"]*\(home\)",place:0\}', 'label:HOME_N,place:0}', regex=True)
sub(r'const QUICK=\["[^"]*\(home\)",', 'const QUICK=[HOME_N,', regex=True)
sub('${ST[x.legs[0].nodes[0]].n==="Okubo"?"5":"2–3"} min from the Airbnb',
    '${Math.max(1,Math.round(hav(HOME.lat,HOME.lon,ST[x.legs[0].nodes[0]].lat,ST[x.legs[0].nodes[0]].lon)*1000/70))} min from ${esc(HOME_SHORT)}')

# the plan tab: built from the trip's days
m = take(r"^const PLAN=\[\n.*?^\];\n^let planDay=0;\{.*?\}\n", src, re.M | re.S)
PLAN_JS = r'''const PLAN=(()=>{if(!TRIP||!Array.isArray(TRIP.days))return[];const out=[];
  const nameOf=k=>k===TRIP.home?HOME_N:TP[k].name;
  for(const d of TRIP.days){const evs=(d.events||[]).filter(e=>inArea(TP[e.place]));if(!evs.length)continue;
    let seq=[];const st=inArea(TP[d.start])?d.start:(HOME_P?TRIP.home:null);if(st)seq.push({k:st});
    evs.forEach(e=>seq.push({k:e.place,t:e.time,title:e.title}));
    const en=inArea(TP[d.end])?d.end:null;if(en)seq.push({k:en});
    seq=seq.filter((x,i)=>i===0||x.k!==seq[i-1].k);
    const trips=[];for(let i=1;i<seq.length;i++){const a=TP[seq[i-1].k],b=TP[seq[i].k];if(hav(a.lat,a.lon,b.lat,b.lon)<1.2)continue;
      trips.push([nameOf(seq[i-1].k),nameOf(seq[i].k),[seq[i].t,seq[i].title].filter(Boolean).join(" · ")])}
    if(trips.length)out.push([d.label||d.date,d.short||d.title||"",d.alert?String(d.alert).replace(/<[^>]+>/g,""):"",trips,d.date])}
  return out})();
let planDay=0;{try{const td=new Intl.DateTimeFormat("en-CA",{timeZone:(TRIP&&TRIP.timezone)||"Asia/Tokyo"}).format(new Date());const i=PLAN.findIndex(p=>p[4]>=td);if(i>=0)planDay=i}catch(e){}}
if(!PLAN.length){const b=document.querySelector('[data-tab="plan"]');if(b)b.hidden=true}
'''
src = src.replace(m.group(0), PLAN_JS, 1)
sub('function renderPlan(){const d=PLAN[planDay];', 'function renderPlan(){const d=PLAN[planDay];if(!d)return;')
sub('Your saved itinerary, for reference.', 'From the trip open in the app.')

(out_dir / "index.html").write_text(src, encoding="utf-8")
print("ok", len(src), "bytes;", "network.js", (out_dir / "network.js").stat().st_size, "bytes")
