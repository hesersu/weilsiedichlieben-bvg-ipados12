// Data access for the public transport.rest API (https://v6.bvg.transport.rest),
// see docs/transport-rest.md. Returns the same formats as the
// weilsiedichlieben API, so the components don't notice the difference.
// transport.rest is run by volunteers: keep requests few (the board fetches
// every 120 seconds) and follow its usage guidelines.
import { apiGet } from "./client";

const PRODUCTS = [
  "suburban",
  "subway",
  "tram",
  "bus",
  "ferry",
  "express",
  "regional",
];

const clampInt = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const REMARK_TYPES = { warning: "disruption", status: "status", hint: "hint" };

const toRemarks = (remarks, standardRemarks) =>
  (remarks || [])
    .map((remark) => ({
      type: REMARK_TYPES[remark.type] || "hint",
      summary: remark.summary || undefined,
      text: remark.text || remark.summary || "",
    }))
    .filter((remark) => remark.text)
    .filter((remark) => standardRemarks || remark.type !== "hint");

const toStop = (stop) => {
  const s = stop || {};
  const location = s.location || {};
  return {
    id: s.id,
    name: s.name,
    lat: location.latitude,
    lon: location.longitude,
  };
};

const productParams = (station) =>
  PRODUCTS.map((name) => [name, station[name] !== false]);

export async function searchStations(query, { language, signal } = {}) {
  const data = await apiGet(
    "/locations",
    [
      ["query", query],
      ["poi", false],
      ["addresses", false],
      ["results", 8],
      ["language", language],
    ],
    { signal },
  );
  return (Array.isArray(data) ? data : [])
    .filter((location) => location && location.id && location.name)
    .map((location) => {
      const stop = toStop(location);
      return { id: stop.id, name: stop.name, lat: stop.lat, lon: stop.lon };
    });
}

function fromDeparture(departure, standardRemarks) {
  const line = departure.line || {};
  return {
    tripId: departure.tripId,
    line: line.name,
    product: line.product,
    direction: departure.direction,
    stop: toStop(departure.stop),
    plannedWhen: departure.plannedWhen,
    when: departure.when || departure.plannedWhen,
    cancelled: departure.cancelled === true,
    platform: departure.platform || departure.plannedPlatform || null,
    remarks: toRemarks(departure.remarks, standardRemarks),
  };
}

// First leg with a vehicle of each journey (walking legs have no line).
function fromJourney(journey, standardRemarks) {
  const legs = (journey && journey.legs) || [];
  const leg = legs.filter((l) => l && l.line && !l.walking)[0];
  if (!leg) return null;
  const line = leg.line || {};
  return {
    tripId: leg.tripId,
    line: line.name,
    product: line.product,
    direction: leg.direction,
    stop: toStop(leg.origin),
    plannedWhen: leg.plannedDeparture,
    when: leg.departure || leg.plannedDeparture,
    cancelled: leg.cancelled === true,
    platform: leg.departurePlatform || leg.plannedDeparturePlatform || null,
    remarks: toRemarks(leg.remarks, standardRemarks),
  };
}

// `station` is an entry of the station settings.
export async function getDepartures(
  station,
  { language, standardRemarks, signal } = {},
) {
  if (PRODUCTS.every((name) => station[name] === false)) return [];

  const offset = clampInt(station.when, 0, 1439, 0);
  const results = clampInt(station.results, 1, 50, 4);
  const when = new Date(Date.now() + offset * 60000).toISOString();
  const destination = station.destination;

  if (destination && destination.id) {
    const data = await apiGet(
      "/journeys",
      [
        ["from", station.id],
        ["to", destination.id],
        ["departure", when],
        ["results", results],
        ...productParams(station),
        ["remarks", true],
        ["language", language],
      ],
      { signal },
    );
    return ((data && data.journeys) || [])
      .map((journey) => fromJourney(journey, standardRemarks))
      .filter(Boolean);
  }

  const data = await apiGet(
    `/stops/${encodeURIComponent(station.id)}/departures`,
    [
      ["when", when],
      ["results", results],
      // Without a long enough window, quiet stops return too few results.
      ["duration", 120],
      ...productParams(station),
      ["remarks", true],
      ["language", language],
    ],
    { signal },
  );
  const departures = Array.isArray(data) ? data : (data && data.departures) || [];
  return departures.map((departure) => fromDeparture(departure, standardRemarks));
}

export async function isAlive({ signal } = {}) {
  try {
    await apiGet(
      "/stops/900100003/departures",
      [
        ["results", 1],
        ["duration", 10],
      ],
      { signal },
    );
    return true;
  } catch {
    return false;
  }
}
