// Key places in Tirumala/Tirupati, as map SEARCHES by name — we don't hard-code locations,
// timings or rules; Google Maps finds the place and the pilgrim checks the pin.

export const PLACES = [
  { key: 'plc_vqc', query: 'Vaikuntam Queue Complex, Tirumala', icon: '🛕' },
  { key: 'plc_anna', query: 'Matrusri Tarigonda Vengamamba Annaprasadam Complex, Tirumala', icon: '🍛' },
  { key: 'plc_laddu', query: 'Laddu counter, Tirumala', icon: '🟠' },
  { key: 'plc_kalyanakatta', query: 'Kalyana Katta, Tirumala', icon: '✂️' },
  { key: 'plc_cro', query: 'Central Reception Office CRO, Tirumala', icon: '🏨' },
  { key: 'plc_alipiri', query: 'Alipiri Padala Mandapam, Tirupati', icon: '🚶' },
  { key: 'plc_mettu', query: 'Srivari Mettu, Tirupati', icon: '⛰️' },
  { key: 'plc_bus', query: 'Tirupati RTC Bus Stand', icon: '🚌' }
];

export const mapsUrl = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
