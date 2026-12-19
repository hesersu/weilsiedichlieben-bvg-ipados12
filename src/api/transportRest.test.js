import { getDepartures, isAlive, searchStations } from "./transportRest";

const station = {
  id: "900100003",
  value: "S+U Alexanderplatz Bhf (Berlin)",
  when: 0,
  results: 4,
  suburban: true,
  subway: true,
  tram: true,
  bus: false,
  ferry: true,
  express: true,
  regional: true,
  destination: null,
};

const jsonResponse = (body, status = 200) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });

const requestedUrl = () => new URL(global.fetch.mock.calls[0][0]);

beforeEach(() => {
  global.fetch = vi.fn(() => jsonResponse({ departures: [] }));
});

describe("transport.rest getDepartures", () => {
  test("asks the stop's departures with product flags", async () => {
    await getDepartures(station, { language: "de", standardRemarks: true });
    const url = requestedUrl();
    expect(url.pathname).toMatch(/\/stops\/900100003\/departures$/);
    expect(url.searchParams.get("results")).toBe("4");
    expect(url.searchParams.get("bus")).toBe("false");
    expect(url.searchParams.get("subway")).toBe("true");
    expect(url.searchParams.get("language")).toBe("de");
  });

  test("converts departures and remarks", async () => {
    global.fetch = vi.fn(() =>
      jsonResponse({
        departures: [
          {
            tripId: "t1",
            line: { name: "U8", product: "subway" },
            direction: "Wittenau",
            stop: {
              id: "900100003",
              name: "Alexanderplatz",
              location: { latitude: 52.5, longitude: 13.4 },
            },
            plannedWhen: "2026-12-20T10:00:00+01:00",
            when: null,
            cancelled: true,
            platform: null,
            remarks: [
              { type: "warning", summary: "Störung", text: "Bauarbeiten" },
              { type: "hint", text: "Fahrradmitnahme möglich" },
            ],
          },
        ],
      }),
    );
    const [departure] = await getDepartures(station, { standardRemarks: false });
    expect(departure).toMatchObject({
      tripId: "t1",
      line: "U8",
      product: "subway",
      direction: "Wittenau",
      stop: { id: "900100003", name: "Alexanderplatz", lat: 52.5, lon: 13.4 },
      when: "2026-12-20T10:00:00+01:00",
      cancelled: true,
    });
    expect(departure.remarks).toEqual([
      { type: "disruption", summary: "Störung", text: "Bauarbeiten" },
    ]);
  });

  test("uses journeys and their first vehicle leg for a direction", async () => {
    global.fetch = vi.fn(() =>
      jsonResponse({
        journeys: [
          {
            legs: [
              { walking: true, origin: { id: "x" } },
              {
                tripId: "t2",
                line: { name: "S7", product: "suburban" },
                direction: "Potsdam",
                origin: { id: "900100003", name: "Alexanderplatz" },
                plannedDeparture: "2026-12-20T10:05:00+01:00",
                departure: "2026-12-20T10:07:00+01:00",
              },
            ],
          },
        ],
      }),
    );
    const departures = await getDepartures(
      { ...station, destination: { id: "900003201", name: "Hbf" } },
      {},
    );
    expect(requestedUrl().pathname).toMatch(/\/journeys$/);
    expect(requestedUrl().searchParams.get("to")).toBe("900003201");
    expect(departures).toHaveLength(1);
    expect(departures[0]).toMatchObject({
      line: "S7",
      when: "2026-12-20T10:07:00+01:00",
      stop: { id: "900100003" },
    });
  });

  test("returns nothing without products", async () => {
    const none = Object.fromEntries(
      ["suburban", "subway", "tram", "bus", "ferry", "express", "regional"].map(
        (p) => [p, false],
      ),
    );
    expect(await getDepartures({ ...station, ...none })).toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe("transport.rest searchStations and isAlive", () => {
  test("maps locations", async () => {
    global.fetch = vi.fn(() =>
      jsonResponse([
        {
          type: "stop",
          id: "900100003",
          name: "Alexanderplatz",
          location: { latitude: 52.5, longitude: 13.4 },
        },
      ]),
    );
    expect(await searchStations("alex")).toEqual([
      { id: "900100003", name: "Alexanderplatz", lat: 52.5, lon: 13.4 },
    ]);
    expect(requestedUrl().pathname).toMatch(/\/locations$/);
  });

  test("isAlive is false on errors", async () => {
    global.fetch = vi.fn(() => jsonResponse({}, 503));
    expect(await isAlive()).toBe(false);
  });
});
