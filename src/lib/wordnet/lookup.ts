/**
 * Three levels of synonym lookup over Open English WordNet 2026.
 *
 *   lookupStrict   L1  members of the word's own synsets only (highest confidence)
 *   lookupExpanded L2  weighted graph expansion over WordNet relations, depth <= 2
 *   lookupRanked   L3  L2 re-scored by gloss (definition) similarity, plus extra
 *                      candidates found by gloss overlap (experimental)
 *
 * Performance notes
 *  - The relation graph is a CSR layout in typed arrays (no per-node objects).
 *  - Search scratch buffers are module-level and reset only where touched, so a
 *    lookup never allocates or clears anything proportional to the whole WordNet.
 *  - Path score = product of edge weights; edges below `minScore` are pruned
 *    immediately, which is what keeps fan-out (e.g. hyponyms of "person") bounded.
 *    `maxFanout` is a second safety cap per node and relation type.
 *  - L3 builds its inverted index lazily, once, on first use.
 *
 * All weights/thresholds are untuned starting values, not WordNet measurements.
 */

export type Pos = "n" | "v" | "a" | "r";
export type SynsetRow = [pos: string, category: number, definition: string, lemmas: string[]];

export interface Graph { offsets: Uint32Array; edges: Uint32Array }          // edges: 2 words per edge
export interface Gloss { offsets: Uint32Array; tokens: Uint16Array; vocabSize: number }

export interface BaseData {
  synsets: SynsetRow[];                    // by synset number
  index: Record<string, number[]>;         // lowercase lemma -> synset numbers, in sense order
  exc: Record<string, string[]>;           // irregular form -> "lemma|pos"
}
export interface GraphData extends BaseData { graph: Graph }
export interface FullData extends GraphData { gloss: Gloss }

// ---------------------------------------------------------------- relations
// Numeric values must match T in build-wordnet.py.
export const REL = {
  hypernym: 0, hyponym: 1, similar: 2, also: 3, attribute: 4, antonym: 5, derivation: 6,
  pertainym: 7, participle: 8, entails: 9, causes: 10, meronym: 11, holonym: 12,
} as const;
export type RelName = keyof typeof REL;
const REL_NAMES = Object.keys(REL) as RelName[];
const NREL = REL_NAMES.length;

export type Kind = "synonym" | "similar" | "broader" | "narrower" | "related" | "opposite" | "textual";
const FAMILY: Kind[] = ["broader", "narrower", "similar", "similar", "related", "opposite", "related",
                        "related", "related", "related", "related", "related", "related"];

/** Starting weights (proposed, not validated). 0 disables a relation. */
export const DEFAULT_WEIGHTS: Record<RelName, number> = {
  similar: 0.85, also: 0.65, derivation: 0.6, pertainym: 0.6, participle: 0.6,
  hypernym: 0.5, hyponym: 0.5, attribute: 0.5, antonym: 0.5, entails: 0.4, causes: 0.4,
  meronym: 0, holonym: 0,
};

// ------------------------------------------------------------------ types
export interface Group { synset: number; pos: Pos; category: number; definition: string; synonyms: string[] }

export interface Candidate {
  word: string; score: number; kind: Kind;
  via: string;                 // e.g. "similar", "hypernym → hyponym", "synset", "gloss"
  synset: number;              // synset the word was taken from
  graph?: number; gloss?: number;   // L3 only: the two components of `score`
}
export interface SenseResult { synset: number; pos: Pos; category: number; definition: string; candidates: Candidate[] }

export interface ExpandOptions {
  maxDepth?: number;           // 0..2, default 2
  minScore?: number;           // prune paths scoring below this, default 0.3
  maxFanout?: number;          // per node and relation type, default 40
  limit?: number;              // max candidates per sense, default 100
  weights?: Partial<Record<RelName, number>>;
}
export interface RankOptions extends ExpandOptions {
  glossWeight?: number;        // share of final score from gloss similarity, default 0.35
  glossCap?: number;           // cosine at/above which gloss score saturates, default 0.5
  discover?: number;           // extra gloss-only synsets per sense, default 0 (off): measured to be noisy
  minGloss?: number;           // cosine needed for a gloss-only synset, default 0.4
  maxDf?: number;              // ignore tokens in more synsets than this when discovering, default 1500
}

// ------------------------------------------------------- shared: find senses
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);   // "constructor" is a real word

const SUFFIX_RULES: Record<Pos, [string, string][]> = {
  n: [["s", ""], ["ses", "s"], ["xes", "x"], ["zes", "z"], ["ches", "ch"], ["shes", "sh"], ["men", "man"], ["ies", "y"]],
  v: [["s", ""], ["ies", "y"], ["es", "e"], ["es", ""], ["ed", "e"], ["ed", ""], ["ing", "e"], ["ing", ""]],
  a: [["er", ""], ["est", ""], ["er", "e"], ["est", "e"]],
  r: [],
};
const POS_LIST: Pos[] = ["n", "v", "a", "r"];

interface Sense { synset: number; key: string; pos: Pos }

/** All senses of a word (exact form, irregular form, regular suffix rules), grouped by POS, in sense order. */
function resolveSenses(data: BaseData, raw: string): Sense[] {
  const word = raw.trim().toLowerCase().replace(/[\s_]+/g, " ");
  const out: Sense[] = [];
  if (!word) return out;
  const seen = new Set<number>();
  const tryLemma = (key: string, pos: Pos) => {
    if (!own(data.index, key)) return;
    for (const id of data.index[key]) {
      if (data.synsets[id][0] !== pos || seen.has(id)) continue;
      seen.add(id);
      out.push({ synset: id, key, pos });
    }
  };
  const irregular = own(data.exc, word) ? data.exc[word] : [];
  for (const pos of POS_LIST) {
    tryLemma(word, pos);
    for (const e of irregular) { const [l, p] = e.split("|"); if (p === pos) tryLemma(l, pos); }
    for (const [suf, rep] of SUFFIX_RULES[pos])
      if (word.length > suf.length && word.endsWith(suf)) tryLemma(word.slice(0, -suf.length) + rep, pos);
  }
  return out;
}

// ---------------------------------------------------------------- Level 1
/** L1: strict synonyms. Members of each synset the word belongs to, minus the word itself. */
export function lookupStrict(data: BaseData, raw: string): Group[] {
  return resolveSenses(data, raw).map(({ synset, key, pos }) => {
    const [, category, definition, lemmas] = data.synsets[synset];
    return { synset, pos, category, definition, synonyms: lemmas.filter(l => l.toLowerCase() !== key) };
  });
}

// ---------------------------------------------------------------- Level 2
interface Resolved { maxDepth: number; minScore: number; maxFanout: number; limit: number; weights: Float32Array }

function resolve(o: ExpandOptions): Resolved {
  const weights = new Float32Array(NREL);
  for (const name of REL_NAMES) weights[REL[name]] = o.weights?.[name] ?? DEFAULT_WEIGHTS[name];
  return {
    maxDepth: Math.max(0, Math.min(2, o.maxDepth ?? 2)),
    minScore: o.minScore ?? 0.3, maxFanout: o.maxFanout ?? 40, limit: o.limit ?? 100, weights,
  };
}

// Scratch space reused across calls; only entries listed in `touched` are ever reset.
let scratch = { best: new Float32Array(0), relA: new Uint8Array(0), relB: new Uint8Array(0) };
const NONE = 255;
function getScratch(n: number) {
  if (scratch.best.length < n)
    scratch = { best: new Float32Array(n), relA: new Uint8Array(n), relB: new Uint8Array(n) };
  return scratch;
}

/** Weighted breadth-first expansion from one sense. Returns candidates sorted by score (not truncated). */
function expand(data: GraphData, s: Sense, o: Resolved): Candidate[] {
  const { synsets, graph: { offsets, edges } } = data;
  const sc = getScratch(synsets.length);
  const { best, relA, relB } = sc;
  const out = new Map<string, Candidate>();
  const add = (word: string, score: number, kind: Kind, via: string, synset: number) => {
    const lw = word.toLowerCase();
    if (lw === s.key) return;
    const prev = out.get(lw);
    if (!prev || score > prev.score) out.set(lw, { word, score, kind, via, synset });
  };

  const home = synsets[s.synset][3];
  for (const w of home) add(w, 1, "synonym", "synset", s.synset);

  // Word-level relations (antonym, derivation, pertainym, ...): only from this word's own sense, one hop.
  for (let k = offsets[s.synset]; k < offsets[s.synset + 1]; k++) {
    const w0 = edges[2 * k], w1 = edges[2 * k + 1];
    const srcMember = w1 >>> 8;
    if (srcMember === NONE) continue;
    const t = w0 >>> 17, w = o.weights[t];
    if (w <= 0 || w < o.minScore) continue;
    if (home[srcMember]?.toLowerCase() !== s.key) continue;
    const dst = w0 & 0x1ffff;
    const target = synsets[dst][3][w1 & 0xff];
    if (target) add(target, w, FAMILY[t], REL_NAMES[t], dst);
  }

  // Synset-level breadth-first search with multiplicative path scores.
  const touched: number[] = [s.synset];
  best[s.synset] = 1; relA[s.synset] = NONE; relB[s.synset] = NONE;
  const qSyn = [s.synset], qScore = [1], qRelA = [NONE], qDepth = [0];
  for (let i = 0; i < qSyn.length; i++) {
    const syn = qSyn[i], score = qScore[i], depth = qDepth[i];
    if (depth >= o.maxDepth || score < best[syn] - 1e-6) continue;           // too deep, or superseded by a better path
    let lastType = -1, count = 0;
    for (let k = offsets[syn]; k < offsets[syn + 1]; k++) {
      const w0 = edges[2 * k];
      if ((edges[2 * k + 1] >>> 8) !== NONE) continue;                       // word-level edge
      const t = w0 >>> 17, w = o.weights[t];
      if (w <= 0) continue;
      if (t !== lastType) { lastType = t; count = 0; }
      if (++count > o.maxFanout) continue;
      const ns = score * w;
      if (ns < o.minScore) continue;
      const dst = w0 & 0x1ffff;
      if (ns <= best[dst] + 1e-6) continue;
      if (best[dst] === 0) touched.push(dst);
      best[dst] = ns;
      relA[dst] = depth === 0 ? t : qRelA[i];
      relB[dst] = depth === 0 ? NONE : t;
      qSyn.push(dst); qScore.push(ns); qRelA.push(relA[dst]); qDepth.push(depth + 1);
    }
  }
  for (let j = 1; j < touched.length; j++) {
    const syn = touched[j], ra = relA[syn], rb = relB[syn];
    const kind: Kind = rb === NONE ? FAMILY[ra] : FAMILY[ra] === FAMILY[rb] ? FAMILY[ra] : "related";
    const via = rb === NONE ? REL_NAMES[ra] : `${REL_NAMES[ra]} → ${REL_NAMES[rb]}`;
    for (const w of synsets[syn][3]) add(w, best[syn], kind, via, syn);
  }
  for (const syn of touched) { best[syn] = 0; relA[syn] = 0; relB[syn] = 0; }

  return [...out.values()].sort((a, b) => b.score - a.score);
}

function senseResult(data: BaseData, s: Sense, candidates: Candidate[]): SenseResult {
  const [, category, definition] = data.synsets[s.synset];
  return { synset: s.synset, pos: s.pos, category, definition, candidates };
}

/** L2: strict synonyms plus words reached through WordNet relations, scored by path weight. One result per sense. */
export function lookupExpanded(data: GraphData, raw: string, opts: ExpandOptions = {}): SenseResult[] {
  const o = resolve(opts);
  return resolveSenses(data, raw).map(s => senseResult(data, s, expand(data, s, o).slice(0, o.limit)));
}

// ---------------------------------------------------------------- Level 3
interface GlossIndex {
  idf: Float32Array; norm: Float32Array; df: Uint32Array;
  postOff: Uint32Array; postDocs: Int32Array; posCode: Uint8Array; acc: Float32Array;
}
const glossCache = new WeakMap<Gloss, GlossIndex>();

/** Built once, on first L3 use: idf, norms, inverted index (counting sort) and a POS table. */
function glossIndex(data: FullData): GlossIndex {
  const hit = glossCache.get(data.gloss);
  if (hit) return hit;
  const { offsets, tokens, vocabSize: V } = data.gloss;
  const N = offsets.length - 1, T = offsets[N];
  const df = new Uint32Array(V);
  for (let i = 0; i < T; i++) df[tokens[i]]++;
  const idf = new Float32Array(V);
  for (let t = 0; t < V; t++) idf[t] = df[t] ? Math.log(N / df[t]) : 0;
  const norm = new Float32Array(N);
  for (let d = 0; d < N; d++) {
    let sum = 0;
    for (let i = offsets[d]; i < offsets[d + 1]; i++) sum += idf[tokens[i]] ** 2;
    norm[d] = Math.sqrt(sum);
  }
  const postOff = new Uint32Array(V + 1);
  for (let t = 0; t < V; t++) postOff[t + 1] = postOff[t] + df[t];
  const cursor = postOff.slice(0, V), postDocs = new Int32Array(T);
  for (let d = 0; d < N; d++)
    for (let i = offsets[d]; i < offsets[d + 1]; i++) postDocs[cursor[tokens[i]]++] = d;
  const code: Record<string, number> = { n: 0, v: 1, a: 2, r: 3 };
  const posCode = new Uint8Array(N);
  for (let d = 0; d < N; d++) posCode[d] = code[data.synsets[d][0]];
  const built = { idf, norm, df, postOff, postDocs, posCode, acc: new Float32Array(N) };
  glossCache.set(data.gloss, built);
  return built;
}

/** idf-weighted cosine between two glosses (binary term frequency); token lists are sorted, so merge. */
function cosine(g: GlossIndex, gl: Gloss, a: number, b: number): number {
  const { offsets, tokens } = gl;
  let i = offsets[a], j = offsets[b]; const ie = offsets[a + 1], je = offsets[b + 1];
  let dot = 0;
  while (i < ie && j < je) {
    const x = tokens[i], y = tokens[j];
    if (x === y) { dot += g.idf[x] ** 2; i++; j++; } else if (x < y) i++; else j++;
  }
  const d = g.norm[a] * g.norm[b];
  return d > 0 ? dot / d : 0;
}

/** Same-POS synsets whose glosses overlap with synset `a`, best first. Uses only rarer tokens (df <= maxDf). */
function glossNeighbours(g: GlossIndex, gl: Gloss, a: number, k: number, minCos: number, maxDf: number): [number, number][] {
  const { offsets, tokens } = gl;
  const touched: number[] = [], acc = g.acc, pos = g.posCode[a];
  for (let i = offsets[a]; i < offsets[a + 1]; i++) {
    const t = tokens[i];
    if (g.df[t] > maxDf) continue;
    const w = g.idf[t] ** 2;
    for (let p = g.postOff[t]; p < g.postOff[t + 1]; p++) {
      const d = g.postDocs[p];
      if (d === a || g.posCode[d] !== pos) continue;
      if (acc[d] === 0) touched.push(d);
      acc[d] += w;
    }
  }
  const res: [number, number][] = [];
  for (const d of touched) {
    const c = acc[d] / (g.norm[a] * g.norm[d]);
    acc[d] = 0;
    if (c >= minCos) res.push([d, c]);
  }
  return res.sort((x, y) => y[1] - x[1]).slice(0, k);
}

/**
 * L3 (experimental): L2 candidates re-scored as (1-w)*graph + w*min(1, cosine/cap),
 * plus gloss-only candidates (kind "textual") that WordNet does not link to the sense.
 * Uses TF-IDF gloss overlap, not embeddings: it adds no model to ship.
 */
export function lookupRanked(data: FullData, raw: string, opts: RankOptions = {}): SenseResult[] {
  const o = resolve(opts);
  const w = opts.glossWeight ?? 0.35, cap = opts.glossCap ?? 0.5;
  const discover = opts.discover ?? 0, minGloss = opts.minGloss ?? 0.4, maxDf = opts.maxDf ?? 1500;
  const g = glossIndex(data), gl = data.gloss;

  return resolveSenses(data, raw).map(s => {
    const cands = expand(data, s, o);
    const have = new Set<string>([s.key]);
    const syns = new Set<number>([s.synset]);
    for (const c of cands) {
      have.add(c.word.toLowerCase()); syns.add(c.synset);
      if (c.kind === "synonym") { c.graph = 1; c.gloss = 1; continue; }
      const cos = cosine(g, gl, s.synset, c.synset);
      c.graph = c.score; c.gloss = cos;
      c.score = (1 - w) * c.graph + w * Math.min(1, cos / cap);
    }
    if (discover > 0) {
      for (const [d, cos] of glossNeighbours(g, gl, s.synset, discover, minGloss, maxDf)) {
        if (syns.has(d)) continue;
        for (const word of data.synsets[d][3]) {
          const lw = word.toLowerCase();
          if (have.has(lw)) continue;
          have.add(lw);
          cands.push({ word, score: w * Math.min(1, cos / cap), kind: "textual", via: "gloss", synset: d, graph: 0, gloss: cos });
        }
      }
    }
    cands.sort((a, b) => b.score - a.score);
    return senseResult(data, s, cands.slice(0, o.limit));
  });
}

// ---------------------------------------------------------------- helpers
/** Split one sense's candidates into display buckets, keeping score order. */
export function groupByKind(cands: Candidate[]): Record<Kind, Candidate[]> {
  const out: Record<Kind, Candidate[]> = { synonym: [], similar: [], broader: [], narrower: [], related: [], opposite: [], textual: [] };
  for (const c of cands) out[c.kind].push(c);
  return out;
}

export interface FlatCandidate { word: string; score: number; kind: Kind; synsets: number[] }
/** Merge senses into one word list. Later senses are discounted: score / (1 + decay * senseIndex). Heuristic. */
export function flatten(results: SenseResult[], senseDecay = 0.1): FlatCandidate[] {
  const m = new Map<string, FlatCandidate>();
  results.forEach((r, i) => {
    for (const c of r.candidates) {
      const sc = c.score / (1 + senseDecay * i), k = c.word.toLowerCase(), prev = m.get(k);
      if (!prev) m.set(k, { word: c.word, score: sc, kind: c.kind, synsets: [r.synset] });
      else { prev.synsets.push(r.synset); if (sc > prev.score) { prev.score = sc; prev.kind = c.kind; } }
    }
  });
  return [...m.values()].sort((a, b) => b.score - a.score);
}