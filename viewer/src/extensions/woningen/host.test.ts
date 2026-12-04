import { afterEach, describe, expect, it, vi } from "vitest";
import { extensionsFor } from "..";
import { HostError } from "../../host/BimHost";
import { LocalHost } from "../../host/LocalHost";
import { WerkplekHost } from "../../host/WerkplekHost";
import { passendBeeld } from "./Plattegrond";
import { legeWijk, rij } from "./wijk";

afterEach(() => vi.unstubAllGlobals());

describe("storage of the neighbourhood", () => {
  it("locally: GET and PUT /lokaal/woningen, with the revision", async () => {
    const wijk = legeWijk("A");
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(JSON.stringify({ wijk, revisie: 3, mag_wijzigen: true })));
    vi.stubGlobal("fetch", fetchMock);
    const host = new LocalHost("http://x");
    expect((await host.woningen.laad()).revisie).toBe(3);
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://x/lokaal/woningen");
    await host.woningen.bewaar(wijk, 3);
    const [url, init] = fetchMock.mock.calls[1];
    expect([String(url), init?.method, JSON.parse(String(init?.body))]).toEqual(["http://x/lokaal/woningen", "PUT", { wijk, revisie: 3 }]);
  });

  it("locally: an old revision is a HostError with its code", async () => {
    const fout = { error_code: "revisie_verouderd", melding: "Intussen opgeslagen.", remedie: "" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(fout), { status: 409 })));
    const mislukt = await new LocalHost("http://x").woningen.bewaar(legeWijk(), 0).catch((e: unknown) => e);
    expect(mislukt).toBeInstanceOf(HostError);
    expect((mislukt as HostError).fout?.error_code).toBe("revisie_verouderd");
  });

  it("in the workspace: bim.woningen and bim.woningen_bewaar", async () => {
    const vraag = vi.fn(async () => ({ wijk: null, revisie: 0, mag_wijzigen: false }));
    const host = new WerkplekHost({ vraag });
    expect(await host.woningen.laad()).toEqual({ wijk: null, revisie: 0, mag_wijzigen: false });
    const wijk = legeWijk();
    await host.woningen.bewaar(wijk, 0);
    expect(vraag.mock.calls).toEqual([["bim.woningen", undefined], ["bim.woningen_bewaar", { wijk, revisie: 0 }]]);
  });

  it("the extension is offered by a host that stores the neighbourhood", () => {
    expect(extensionsFor(new LocalHost("http://x")).map((e) => e.id)).toEqual(["tekeningen", "assets", "woningen"]);
    const zonder = { project: vi.fn(), laad: vi.fn(), eigenschappen: vi.fn() };
    expect(extensionsFor(zonder)).toEqual([]);
  });
});

describe("the plan view", () => {
  it("fits all plots with room around them, and has a default for an empty plan", () => {
    const wijk = legeWijk();
    expect(passendBeeld(wijk, 800, 600)).toEqual({ cx: 0, cy: 10, schaal: 12 });
    wijk.kavels = rij(wijk, wijk.types[0], 4, { x: 0, y: 0, rotatie: 0 }, true);
    const beeld = passendBeeld(wijk, 800, 600);
    expect(beeld.cx).toBeCloseTo(10.8);
    expect(beeld.cy).toBeCloseTo(12);
    // 21.6 m wide and 24 m deep with 16 m around it: the height decides.
    expect(beeld.schaal).toBeCloseTo(600 / 40);
  });
});

describe("documents and the storage of extensions", () => {
  it("locally: /lokaal/documenten, /lokaal/document and /lokaal/uitbreidingen/<id>", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, _init?: RequestInit) =>
      String(url).includes("/lokaal/document?") ? new Response(new Uint8Array([1, 2])) : new Response(JSON.stringify({ gegevens: null, revisie: 2 })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const host = new LocalHost("http://x");
    await host.documenten.lijst();
    const bytes = await host.documenten.laad({ soort: "bestand", sleutel: "T/a b.pdf", versie: "0123456789ab" });
    expect(new Uint8Array(bytes)).toEqual(new Uint8Array([1, 2]));
    expect((await host.opslag.laad("assets")).revisie).toBe(2);
    await host.opslag.bewaar("assets", { assets: [] }, 2);
    expect(fetchMock.mock.calls.map(([url, init]) => [String(url), init?.method ?? "GET"])).toEqual([
      ["http://x/lokaal/documenten", "GET"],
      ["http://x/lokaal/document?sleutel=T%2Fa+b.pdf&versie=0123456789ab", "GET"],
      ["http://x/lokaal/uitbreidingen/assets", "GET"],
      ["http://x/lokaal/uitbreidingen/assets", "PUT"],
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[3][1]?.body))).toEqual({ gegevens: { assets: [] }, revisie: 2 });
  });

  it("in the workspace: bim.documenten, bim.document_laad, bim.uitbreiding and bim.uitbreiding_bewaar", async () => {
    const bron = { soort: "bestand" as const, sleutel: "f1", versie: "2" };
    const vraag = vi.fn(async (soort: string) => (soort === "bim.document_laad" ? { bytes: new Uint8Array([5]).buffer } : { gegevens: null, revisie: 0 }));
    const host = new WerkplekHost({ vraag });
    await host.documenten.lijst();
    expect(new Uint8Array(await host.documenten.laad(bron))).toEqual(new Uint8Array([5]));
    await host.opslag.laad("tekeningen");
    await host.opslag.bewaar("tekeningen", { koppelingen: {} }, 0);
    expect(vraag.mock.calls).toEqual([
      ["bim.documenten", undefined],
      ["bim.document_laad", { bron }],
      ["bim.uitbreiding", { uitbreiding: "tekeningen" }],
      ["bim.uitbreiding_bewaar", { uitbreiding: "tekeningen", gegevens: { koppelingen: {} }, revisie: 0 }],
    ]);
  });
});
