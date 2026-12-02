# Trip file format (`trip-planner/1`)

A trip is one JSON file. Import it from the **Trips** tab (file, pasted text, or a link), and export it the same way to back it up or send it to someone. The app stores trips only on the phone; nothing is uploaded.

Only `format`, `title` and `days` are required. Every other section is optional: leave it out and its screen simply doesn't appear.

Text fields marked *rich* may contain simple HTML: `<b>`, `<i>`, `<a href>`, `<span class="jp">` (yellow highlight for sign text), `<br>`, lists. Anything else is stripped.

```jsonc
{
  "format": "trip-planner/1",
  "id": "japan-2026",            // keep it the same when you re-import an updated file, so it replaces the old one
  "lang": "en",                  // the language the trip is written in ("en" or "es" for the app's buttons)
  "title": "Japan Trip",
  "titleLocal": "日本",            // optional accent next to the title
  "subtitle": "Nov 28 – Dec 10",
  "timezone": "Asia/Tokyo",      // used to work out "today" and "next up"
  "start": "2026-11-28", "end": "2026-12-10",
  "home": "home",                // place id of where you're staying
  "homeLabel": "Hotel",

  "places": {                    // every spot the plan refers to, by id
    "home":   { "name": "Hotel", "lat": 35.6909, "lon": 139.7003, "q": "address or search text" },
    "sensoji":{ "name": "Sensō-ji", "lat": 35.7148, "lon": 139.7967, "q": "Senso-ji" },
    "ramen":  { "name": "Ramen", "lat": 35.70, "lon": 139.70, "q": "…", "url": "https://maps.app.goo.gl/…", "food": true }
    // "food": true draws a green pin; "url" overrides the Google Maps link; "useQuery": true routes to "q" instead of the coordinates
  },

  "days": [{
    "id": "dec-01", "date": "2026-12-01", "label": "Tue Dec 1", "short": "Shibuya",
    "title": "Pokémon & thrift", "summary": "rich text",
    "weather": { "text": "Sunny", "temp": "14° / 6°", "wet": false },
    "start": "hotel", "end": "home",    // optional; default is the home place
    "fitHome": true,                    // keep home in the map view
    "alert": "rich text shown in a yellow box",
    "events": [
      { "time": "10:20", "title": "Leave", "note": "rich text", "place": "home" },
      { "time": "22:00", "title": "Flight", "flight": "CZ328 · LAX 22:00 → CAN 05:55" }
    ]
  }],

  "basemap": {                   // optional background for the day map
    "land": [[[lon, lat], …]],   // coastline polygons
    "lines": [[[lat, lon], …]],  // rail lines
    "stations": [["Shinjuku", [lat, lon]]],
    "labels": [["TOKYO", [lat, lon]]]
  },

  "info": {
    "addressTitle": "Hotel & bookings",
    "address": "Address to show a taxi driver (copy button)",
    "facts": [["Check-in", "Mon Nov 30 from 16:00"]],          // value is rich text
    "weatherTitle": "Weather outlook",
    "weather": [{ "day": "Mon Nov 30", "place": "Tokyo", "text": "Sunny" }],
    "weatherNote": "rich text"
  },
  "todo": [{ "tag": "Book", "title": "Shinkansen", "text": "rich text" }],   // ticks are saved on the phone

  "costs": {
    "local": { "code": "JPY", "symbol": "¥" },
    "home":  { "code": "MXN", "symbol": "$", "suffix": " MXN" },
    "rate": 0.125,               // 1 local = rate home (editable in the app)
    "people": 2,
    "items": [
      { "label": "Flights", "amount": 30356, "currency": "home", "status": "booked" },
      { "label": "Return flight", "amount": null, "currency": "home", "status": "todo" },
      { "label": "Food", "amount": 4000, "currency": "local", "status": "estimate", "perPerson": true, "perDay": 9.5, "editable": true }
    ],
    "note": "rich text"
  },

  "lists": [{                    // restaurants, shops, anything
    "id": "food", "title": "Food & thrift",
    "sections": [{ "title": "…", "intro": "rich", "sources": "rich",
      "groups": [{ "name": "Ramen", "items": [
        { "name": "…", "desc": "rich", "price": "~¥1,000", "where": "5 min walk", "hours": "11:00–21:00", "q": "Google Maps search", "pick": true }
      ]}]
    }]
  }],

  "guides": [{                   // step-by-step station guides
    "id": "kyoto", "title": "Station guide: Kyoto & Nara", "intro": "rich", "footer": "rich",
    "days": [{ "label": "Wed Dec 2", "date": "2026-12-02", "legs": [{
      "time": "09:45", "color": "#d7262f", "title": "Kyoto → Nara", "line": "Kintetsu · 35 min",
      "board": ["近鉄奈良", "Kintetsu-Nara", "← left", "right →"],   // station sign
      "showDriver": "Address for a taxi (rich)",
      "steps": ["rich", "rich"], "note": "rich", "links": [["Label", "https://…"]]
    }]}]
  }],

  "routeMaps": [{                // bus/train route maps (e.g. Kyoto city buses)
    "id": "kyoto-bus", "title": "Kyoto bus map", "intro": "rich", "defaultText": "rich",
    "stops":  { "gion": { "name": "Gion", "ja": "祇園", "lat": 35.0037, "lon": 135.7778, "major": true, "label": [9, -7, "start"] } },
    "sights": { "kd": { "name": "Kiyomizu-dera", "ja": "清水寺", "lat": 34.9949, "lon": 135.785 } },
    "routes": [{ "id": "207", "name": "207", "style": "r", "color": "#d43a3f", "label": "Loop", "numbers": "", "desc": "rich", "stops": ["gion", "kd"], "dash": "14 10" }],
    "roads": [{ "name": "Shijō-dōri", "pts": [[lat, lon], …] }],
    "water": [{ "name": "Kamo River", "pts": [[lat, lon], …] }],
    "here": "gion", "hereLabel": "You",
    "hopsTitle": "Today, step by step",
    "hops": [{ "time": "7:45", "title": "Gion → Kiyomizu", "route": "207", "text": "rich", "alt": "rich" }],
    "tipsTitle": "How to ride", "tips": ["rich"], "notes": ["rich"],
    "home": ["gion", "kd"]       // stops the map frames when it opens
  }],

  "transit": { "tokyo": true }   // show the Tokyo route finder (it uses this trip's home and places)
}
```

An exported file also carries `_state` (your ticked to-dos and cost edits), so importing it on another phone restores them.
