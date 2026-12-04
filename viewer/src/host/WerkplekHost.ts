import type { Clash, ClashRound, ClashSettings, ClashStatus, ClashTrend, Comment, Extensions, Topic, Viewpoint } from "../model/bcf";
import {
  HostError,
  type BimHost,
  type Coordinatie,
  type ElementProperties,
  type DocumentInfo,
  type Documenten,
  type ModelSource,
  type Opgeslagen,
  type Project,
  type UitbreidingsOpslag,
  type Woningen,
} from "./BimHost";
import type { WijkDocument } from "../extensions/woningen/wijk";

/**
 * The channel to the guest page of the SuperCloud workspace, set up by the workspace bridge in the iframe
 * (`window.werkplekBim`): the bridge checks origins, does the hello handshake and numbers the requests.
 */
export interface WerkplekKanaal {
  vraag(soort: string, extra?: Record<string, unknown>, overdracht?: Transferable[]): Promise<unknown>;
}

declare global {
  interface Window {
    werkplekBim?: WerkplekKanaal;
  }
}

/** Fields of the envelope of a bridge message: a request never carries them itself. */
const ENVELOP = new Set(["soort", "id", "werkplek"]);

/** Host in the workspace: everything goes through the guest page, which acts with the user's own session. */
export class WerkplekHost implements BimHost {
  /** Issues and clashes, as bim.* messages that the guest page executes for the model folder of the page. */
  readonly coordinatie: Coordinatie;
  /** The neighbourhood of the housing extension, stored with the project on the customer site. */
  readonly woningen: Woningen;
  /** The PDFs in the model folder; the guest page reads them from Storage with the user's session. */
  readonly documenten: Documenten;
  /** Data of the extensions, stored with the project on the customer site. */
  readonly opslag: UitbreidingsOpslag;

  constructor(private readonly kanaal: WerkplekKanaal) {
    const vraag = <T>(soort: string, extra?: Record<string, unknown>) => this.vraag(soort, extra) as Promise<T>;
    this.woningen = {
      laad: () => vraag<WijkDocument>("bim.woningen"),
      bewaar: (wijk, revisie) => vraag<WijkDocument>("bim.woningen_bewaar", { wijk, revisie }),
    };
    this.documenten = {
      lijst: () => vraag<DocumentInfo[]>("bim.documenten"),
      laad: async (bron) => bytesVan(await this.vraag("bim.document_laad", { bron })),
    };
    this.opslag = {
      laad: (uitbreiding) => vraag<Opgeslagen>("bim.uitbreiding", { uitbreiding }),
      bewaar: (uitbreiding, gegevens, revisie) => vraag<Opgeslagen>("bim.uitbreiding_bewaar", { uitbreiding, gegevens, revisie }),
    };
    this.coordinatie = {
      instellingen: () => vraag<Extensions>("bim.instellingen"),
      issues: () => vraag<Topic[]>("bim.issues"),
      issueBewaar: (topic) => vraag<Topic>("bim.issue_bewaar", { topic }),
      issueVerwijder: async (guid) => void (await vraag("bim.issue_verwijder", { guid })),
      reacties: (guid) => vraag<Comment[]>("bim.reacties", { guid }),
      reactieBewaar: (guid, reactie) => vraag<Comment>("bim.reactie_bewaar", { guid, reactie }),
      standpunten: (guid) => vraag<Viewpoint[]>("bim.standpunten", { guid }),
      standpuntBewaar: (guid, standpunt) => vraag<Viewpoint>("bim.standpunt_bewaar", { guid, standpunt }),
      snapshot: (guid, standpunt) => vraag("bim.snapshot", { guid, standpunt }),
      bcfExport: (versie) => vraag("bim.bcf_export", { versie }),
      bcfImport: () => vraag("bim.bcf_import"),
      botsingsrondeControles: (controles, voorinstelling, titel) =>
        vraag("bim.botsingsronde_start", { controles, voorinstelling, ...(titel ? { titel } : {}) }),
      botsingsrondes: () => vraag<ClashRound[]>("bim.botsingsrondes"),
      botsingen: (ronde) => vraag<Clash[]>("bim.botsingen", { ronde }),
      botsingStatus: (botsing, status: ClashStatus, reden) =>
        vraag<Clash>("bim.botsing_status", { botsing, status, ...(reden !== undefined ? { reden } : {}) }),
      botsingStatusVeel: (botsingen, status: ClashStatus, reden) =>
        vraag<Clash[]>("bim.botsing_status_veel", { botsingen, status, ...(reden !== undefined ? { reden } : {}) }),
      botsingInstellingen: () => vraag<ClashSettings>("bim.botsing_instellingen"),
      botsingInstellingenBewaar: ({ regels, weergaven }) =>
        vraag<ClashSettings>("bim.botsing_instellingen_bewaar", {
          ...(regels !== undefined ? { regels } : {}),
          ...(weergaven !== undefined ? { weergaven } : {}),
        }),
      botsingTrends: (ronde) => vraag<ClashTrend[]>("bim.botsing_trends", { ronde }),
      botsingNaarIssue: (botsing) => vraag<Topic>("bim.botsing_naar_issue", { botsing }),
    };
  }

  /** The workspace channel when the viewer runs in the workspace, otherwise null. */
  static fromWindow(venster: Window = window): WerkplekHost | null {
    return venster.werkplekBim ? new WerkplekHost(venster.werkplekBim) : null;
  }

  async project(): Promise<Project> {
    return (await this.vraag("bim.project")) as Project;
  }

  async laad(bron: ModelSource, deel: string): Promise<ArrayBuffer> {
    return bytesVan(await this.vraag("bim.laad", { bron, deel }));
  }

  async eigenschappen(bron: ModelSource, globalids: string[]): Promise<Record<string, ElementProperties>> {
    return (await this.vraag("bim.eigenschappen", { bron, globalids })) as Record<string, ElementProperties>;
  }

  private async vraag(soort: string, extra?: Record<string, unknown>): Promise<unknown> {
    // The bridge puts the fields next to its own envelope; one of the same name would change the request.
    const botsend = Object.keys(extra ?? {}).filter((veld) => ENVELOP.has(veld));
    if (botsend.length) {
      throw new HostError(0, { error_code: "veld_gereserveerd", melding: `Gereserveerd veld: ${botsend.join(", ")}`, remedie: "" });
    }
    try {
      return await this.kanaal.vraag(soort, extra);
    } catch (fout) {
      const code = (fout as { code?: unknown } | null)?.code;
      const melding = fout instanceof Error ? fout.message : String(fout);
      throw new HostError(0, { error_code: typeof code === "string" ? code : "werkplek", melding, remedie: "" });
    }
  }
}

function bytesVan(antwoord: unknown): ArrayBuffer {
  const bytes = (antwoord as { bytes?: unknown } | null)?.bytes;
  if (!(bytes instanceof ArrayBuffer)) {
    throw new HostError(0, { error_code: "geen_bytes", melding: "De werkplek gaf geen bytes terug.", remedie: "" });
  }
  return bytes;
}
