import type { Gloss, GraphData } from "./lookup.ts";

/** Fetch bytes; gunzip if the payload is still gzipped (some servers add Content-Encoding, some don't). */
async function fetchBytes(url: string, f: typeof fetch): Promise<ArrayBuffer> {
  const res = await f(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const b = new Uint8Array(buf);
  if (b.length > 2 && b[0] === 0x1f && b[1] === 0x8b)
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return buf;
}
const fetchJson = async <T>(url: string, f: typeof fetch): Promise<T> => {
  const res = await f(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
};

export function parseGraph(buf: ArrayBuffer): GraphData["graph"] {
  const u = new Uint32Array(buf), N = u[0], E = u[1];                      // header: [N, E, 0, 0]
  return { offsets: u.subarray(4, 4 + N + 1), edges: u.subarray(4 + N + 1, 4 + N + 1 + 2 * E) };
}
export function parseGloss(buf: ArrayBuffer): Gloss {
  const u = new Uint32Array(buf), N = u[0], V = u[1], T = u[2];             // header: [N, V, T, 0]
  const tokOffsetBytes = (4 + N + 1) * 4;
  return { offsets: u.subarray(4, 4 + N + 1), tokens: new Uint16Array(buf, tokOffsetBytes, T), vocabSize: V };
}

const defaultBase = () => (import.meta.env?.BASE_URL ?? "/") + "data/";

/** Layers 1 and 2. About 5.2 MB gzipped. Call once at startup and keep the result in a module-level variable. */
export async function loadData(base = defaultBase(), f: typeof fetch = fetch): Promise<GraphData> {
  const [synsets, index, exc, graph] = await Promise.all([
    fetchJson<GraphData["synsets"]>(base + "synsets.json", f),
    fetchJson<GraphData["index"]>(base + "index.json", f),
    fetchJson<GraphData["exc"]>(base + "exc.json", f),
    fetchBytes(base + "graph.bin.gz", f).then(parseGraph),
  ]);
  return { synsets, index, exc, graph };
}

/** Layer 3 only. About 1.1 MB gzipped; fetch it when the user first asks for ranked results. */
export async function loadGloss(base = defaultBase(), f: typeof fetch = fetch): Promise<Gloss> {
  return parseGloss(await fetchBytes(base + "gloss.bin.gz", f));
}