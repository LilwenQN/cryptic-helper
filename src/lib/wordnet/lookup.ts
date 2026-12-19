export type Pos = "n" | "v" | "a" | "r";
export type SynsetRow = [pos: string, category: number, definition: string, lemmas: string[]];

export interface Data {
  synsets: SynsetRow[];                    // indexed by synset number
  index: Record<string, number[]>;         // lowercase lemma -> synset numbers
  exc: Record<string, string[]>;           // irregular form -> "lemma|pos"
}
export interface Group { pos: Pos; category: number; definition: string; synonyms: string[]; }

const RULES: Record<Pos, [string, string][]> = {
  n: [["s",""],["ses","s"],["xes","x"],["zes","z"],["ches","ch"],["shes","sh"],["men","man"],["ies","y"]],
  v: [["s",""],["ies","y"],["es","e"],["es",""],["ed","e"],["ed",""],["ing","e"],["ing",""]],
  a: [["er",""],["est",""],["er","e"],["est","e"]],
  r: [],
};

export function lookup(data: Data, raw: string): Group[] {
  const word = raw.trim().toLowerCase().replace(/[\s_]+/g, " ");
  const groups: Group[] = [];
  const seen = new Set<number>();

  // candidate lemma per POS: exact match, irregular form, then suffix rules
  const tryLemma = (lemma: string, pos: Pos) => {
    for (const id of data.index[lemma] ?? []) {
      const row = data.synsets[id];
      const p = (row[0] === "s" ? "a" : row[0]) as Pos;
      if (p !== pos || seen.has(id)) continue;
      seen.add(id);
      groups.push({ pos: p, category: row[1], definition: row[2],
        synonyms: row[3].filter(l => l.toLowerCase() !== lemma) });
    }
  };
  for (const pos of ["n","v","a","r"] as Pos[]) {
    tryLemma(word, pos);
    for (const e of data.exc[word] ?? []) {
      const [l, p] = e.split("|");
      if (p === pos) tryLemma(l, pos);
    }
    for (const [suf, rep] of RULES[pos])
      if (word.endsWith(suf) && word.length > suf.length) tryLemma(word.slice(0, -suf.length) + rep, pos);
  }
  return groups;
}