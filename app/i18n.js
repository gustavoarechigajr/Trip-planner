/* Interface text. Trip content stays in whatever language the trip file is written in. */
const STRINGS = {
  en: {
    today: "Today", plan: "Days", go: "Transit", info: "Info", trips: "Trips",
    offline: "Offline", noTrip: "No trip loaded yet",
    welcome: "Import a trip file to get started. Everything is saved on this phone and works without signal.",
    importFile: "Import trip file", importPaste: "Paste trip JSON", importUrl: "Import from a link", tryExample: "Try the example trip",
    exportTrip: "Export this trip", share: "Share file", del: "Delete", use: "Open", active: "Open now",
    leavingIn: (d, h) => `Leaving in <b>${d ? d + " days " : ""}${h} h</b>`,
    tripDay: (n, of) => `Trip day <b>${n} of ${of}</b>`, welcomeHome: "Welcome home",
    nextUp: "Next up", laterToday: "Later today", allDay: "Whole day", openDay: "Open the full day",
    day: "Day", noStops: "No mapped stops today.",
    mapNote: s => `The dotted line starts at ${s} and follows the day in order. Tap a number to zoom in; ⤢ shows the whole day.`,
    legsHead: "Today's route in Google Maps, step by step", transit: "Train / transit directions",
    walking: (n, via) => `Walking · ${n} stops` + (via ? ` via ${via}` : ""), open: "Open ↗", back: "back",
    mapLink: "Map ↗", getHere: "Get here ↗", toHome: h => `To ${h}`, showOnMap: n => `Show ${n} on the map`,
    zoomIn: "Zoom in", zoomOut: "Zoom out", fitAll: "Show everything",
    stay: "Stay", copyAddr: "Copy address for a taxi", copied: "Copied", weather: "Weather", todo: "To-do",
    costs: "Costs", booked: "Booked", estimate: "Estimate", notBooked: "not booked", total: "Total, about",
    rate: (l, h) => `1 ${l} in ${h}`, perPersonDay: "per person / day", people: "People",
    lists: "Lists", guides: "Station guides", maps: "Route maps", transitTools: "City transit",
    tokyoTransit: "Tokyo route finder", tokyoTransitSub: "Any station to any station: JR, Metro, Toei & more",
    tapPlate: "Tap a route plate", stopsLbl: "Routes:", maps2: "Maps ↗",
    yourTrips: "Your trips", importDone: t => `Imported “${t}”`, importBad: "That file isn't a trip file this app can read.",
    confirmDel: t => `Delete “${t}” from this phone?`, replaced: t => `Updated “${t}”`,
    storage: "Saved on this phone only. Export to back it up or move it to another phone.",
    appUpdate: "Check for app updates", upToDate: "App is up to date", updated: "Updated. Reloading…",
    language: "Language", saveOffline: "Ready to use offline", notOffline: "Open once with signal to save offline",
    fileFormat: "Trip file format", lang: "en", locale: "en-US"
  },
  es: {
    today: "Hoy", plan: "Días", go: "Transporte", info: "Info", trips: "Viajes",
    offline: "Sin conexión", noTrip: "Todavía no hay un viaje",
    welcome: "Importa un archivo de viaje para empezar. Todo se guarda en este teléfono y funciona sin señal.",
    importFile: "Importar archivo de viaje", importPaste: "Pegar JSON del viaje", importUrl: "Importar desde un enlace", tryExample: "Probar el viaje de ejemplo",
    exportTrip: "Exportar este viaje", share: "Compartir archivo", del: "Borrar", use: "Abrir", active: "Abierto",
    leavingIn: (d, h) => `Salen en <b>${d ? d + " días " : ""}${h} h</b>`,
    tripDay: (n, of) => `Día <b>${n} de ${of}</b>`, welcomeHome: "Bienvenidos a casa",
    nextUp: "Sigue", laterToday: "Más tarde hoy", allDay: "Todo el día", openDay: "Ver el día completo",
    day: "Día", noStops: "Hoy no hay paradas en el mapa.",
    mapNote: s => `La línea punteada empieza en ${s} y sigue el día en orden. Toca un número para acercar; ⤢ muestra todo el día.`,
    legsHead: "Ruta del día en Google Maps, paso a paso", transit: "Indicaciones en tren / transporte",
    walking: (n, via) => `Caminando · ${n} paradas` + (via ? ` pasando por ${via}` : ""), open: "Abrir ↗", back: "regreso",
    mapLink: "Mapa ↗", getHere: "Cómo llegar ↗", toHome: h => `Hacia ${h}`, showOnMap: n => `Ver ${n} en el mapa`,
    zoomIn: "Acercar", zoomOut: "Alejar", fitAll: "Ver todo",
    stay: "Hospedaje", copyAddr: "Copiar dirección para el taxi", copied: "Copiado", weather: "Clima", todo: "Pendientes",
    costs: "Costos", booked: "Pagado", estimate: "Estimado", notBooked: "sin reservar", total: "Total, aprox.",
    rate: (l, h) => `1 ${l} en ${h}`, perPersonDay: "por persona / día", people: "Personas",
    lists: "Listas", guides: "Guías de estación", maps: "Mapas de rutas", transitTools: "Transporte de la ciudad",
    tokyoTransit: "Buscador de rutas de Tokio", tokyoTransitSub: "De cualquier estación a cualquier otra: JR, Metro, Toei y más",
    tapPlate: "Toca una ruta", stopsLbl: "Rutas:", maps2: "Mapa ↗",
    yourTrips: "Tus viajes", importDone: t => `Importado “${t}”`, importBad: "Ese archivo no es un viaje que esta app pueda leer.",
    confirmDel: t => `¿Borrar “${t}” de este teléfono?`, replaced: t => `Actualizado “${t}”`,
    storage: "Se guarda solo en este teléfono. Exporta para respaldarlo o pasarlo a otro teléfono.",
    appUpdate: "Buscar actualizaciones", upToDate: "La app está al día", updated: "Actualizada. Recargando…",
    language: "Idioma", saveOffline: "Lista para usar sin conexión", notOffline: "Ábrela una vez con señal para guardarla",
    fileFormat: "Formato del archivo de viaje", lang: "es", locale: "es-MX"
  }
};
function pickLang() {
  const saved = localStorage.getItem("tp:lang");
  if (saved && STRINGS[saved]) return saved;
  return (navigator.language || "en").toLowerCase().startsWith("es") ? "es" : "en";
}
let T = STRINGS[pickLang()];
function setLang(l) { localStorage.setItem("tp:lang", l); T = STRINGS[l]; document.documentElement.lang = l; }
