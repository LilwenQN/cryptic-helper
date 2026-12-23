#!/usr/bin/env python3
"""Open English WordNet 2026 (WN-LMF XML) -> compact files for the browser.

Usage:  python3 build-wordnet.py english-wordnet-2026.xml.gz  public/data/
Source: https://github.com/globalwordnet/english-wordnet/releases/download/2026-edition/english-wordnet-2026.xml.gz
Data licence: CC BY 4.0 (keep an attribution line in the app).

Outputs
  synsets.json    [pos, categoryId, definition, lemmas[]] per synset number
  index.json      lowercase lemma -> synset numbers, in WordNet sense order
  exc.json        irregular form -> ["lemma|pos"]
  categories.json lexicographer file names
  graph.bin.gz    CSR relation graph, gzipped (Uint32): [N,E,0,0] offsets[N+1] edges[2E]
  gloss.bin.gz    CSR gloss tokens, gzipped: [N,V,T,0] u32 offsets[N+1] u16 tokens[T]
Edge = 2 x uint32:  w0 = dst | type<<17          (dst < 2^17)
                    w1 = srcMember<<8 | dstMember (0xFF = whole synset)
"""
import gzip, json, re, struct, sys
import xml.etree.ElementTree as ET
from array import array
from collections import defaultdict
from pathlib import Path

src = sys.argv[1]
out = Path("../public/data/")
out.mkdir(parents=True, exist_ok=True)

fold = lambda p: "a" if p == "s" else p                 # adjective satellites -> adjectives

# edge types (keep in sync with REL in lookup.ts)
T = dict(hypernym=0, hyponym=1, similar=2, also=3, attribute=4, antonym=5, derivation=6,
         pertainym=7, participle=8, entails=9, causes=10, meronym=11, holonym=12)
SYN_REL = {"hypernym": "hypernym", "hyponym": "hyponym", "similar": "similar", "also": "also",
           "attribute": "attribute", "entails": "entails", "is_entailed_by": "entails",
           "causes": "causes", "is_caused_by": "causes",
           "mero_part": "meronym", "mero_substance": "meronym", "mero_member": "meronym",
           "holo_part": "holonym", "holo_substance": "holonym", "holo_member": "holonym"}
SENSE_REL = {"antonym", "derivation", "pertainym", "participle", "also"}   # lexical (word-to-word)

entries, synsets, syn_rels = [], {}, {}
sense_loc, sense_rels = {}, []                          # sense id -> (synset id, entry id)
lemma_of = {}
with gzip.open(src) as f:
    for _, el in ET.iterparse(f, events=("end",)):
        if el.tag == "LexicalEntry":
            lem = el.find("Lemma"); eid = el.get("id")
            lemma_of[eid] = lem.get("writtenForm")
            senses = el.findall("Sense")
            entries.append((lem.get("writtenForm"), fold(lem.get("partOfSpeech")),
                            [x.get("writtenForm") for x in el.findall("Form")],
                            [s.get("synset") for s in senses]))          # XML order = sense order
            for s in senses:
                sense_loc[s.get("id")] = (s.get("synset"), eid)
                for r in s.findall("SenseRelation"):
                    if r.get("relType") in SENSE_REL:
                        sense_rels.append((s.get("synset"), eid, r.get("relType"), r.get("target")))
            el.clear()
        elif el.tag == "Synset":
            sid = el.get("id")
            synsets[sid] = (fold(el.get("partOfSpeech")), el.get("lexfile"),
                            el.findtext("Definition") or "", el.get("members").split())
            syn_rels[sid] = [(r.get("relType"), r.get("target")) for r in el.findall("SynsetRelation")]
            el.clear()

ids = sorted(synsets); num = {s: i for i, s in enumerate(ids)}; N = len(ids)
assert N < (1 << 17)
cats = sorted({s[1] for s in synsets.values()}); cat_i = {c: i for i, c in enumerate(cats)}
assert all(m in lemma_of for s in synsets.values() for m in s[3]), "member without entry"
rows = [[synsets[s][0], cat_i[synsets[s][1]], synsets[s][2],
         [lemma_of[m] for m in synsets[s][3] if m in lemma_of]] for s in ids]

index, exc = {}, defaultdict(set)
for lemma, pos, forms, ss in entries:
    key = lemma.lower(); lst = index.setdefault(key, [])
    for s in ss:
        if num[s] not in lst: lst.append(num[s])                         # keep sense order
    for fm in forms: exc[fm.lower()].add(f"{key}|{pos}")
exc = {k: sorted(v) for k, v in sorted(exc.items()) if k not in index}

# ---- relation graph (CSR) ----
member_idx = {sid: {m: i for i, m in enumerate(synsets[sid][3])} for sid in ids}
adj = [set() for _ in range(N)]
for sid, rels in syn_rels.items():
    for rt, tgt in rels:
        if rt in SYN_REL and tgt in num:
            adj[num[sid]].add((T[SYN_REL[rt]], num[tgt], 0xFF, 0xFF))
for ssid, eid, rt, tgt in sense_rels:
    if tgt not in sense_loc: continue
    tsid, teid = sense_loc[tgt]
    if tsid in num and eid in member_idx[ssid] and teid in member_idx[tsid]:
        adj[num[ssid]].add((T[rt], num[tsid], member_idx[ssid][eid], member_idx[tsid][teid]))
offsets, edges = array("I", [0]), array("I")
for a in adj:
    for (t, dst, sm, dm) in sorted(a):
        edges.append(dst | (t << 17)); edges.append((sm << 8) | dm)
    offsets.append(len(edges) // 2)
E = len(edges) // 2
def write_gz(path, header, *arrays):                       # pre-gzipped: size doesn't depend on server config
    with gzip.GzipFile(path, "wb", compresslevel=9, mtime=0) as f:
        f.write(header)
        for a in arrays: f.write(a.tobytes())
write_gz(out / "graph.bin.gz", struct.pack("<4I", N, E, 0, 0), offsets, edges)

# ---- gloss tokens (CSR, deduped + sorted per synset) ----
STOP = set("""a an the of to in on at by for with from as or and but not no nor if is are was were be been being it its
this that these those which who whom whose what when where while than then there their they them he she his her you your
one ones any some such into onto over under between about after before during through usually especially often
also used use make made makes being have has had do does done can may might will would should up out off very more most
other another each both either neither etc""".split())
def stem(w):
    if len(w) > 4 and w.endswith("ies"): return w[:-3] + "y"
    if len(w) > 5 and w.endswith("sses"): return w[:-2]
    if len(w) > 3 and w.endswith("s") and not w.endswith(("ss", "us", "is")): w = w[:-1]
    if len(w) > 5 and w.endswith("ing"): return w[:-3]
    if len(w) > 4 and w.endswith("ed"): return w[:-2]
    return w
vocab = {}
g_off, g_tok = array("I", [0]), array("H")
for r in rows:
    toks = {stem(w) for w in re.findall(r"[a-z]+", r[2].lower()) if len(w) > 2 and w not in STOP}
    for t in sorted(toks): vocab.setdefault(t, len(vocab))                # deterministic ids
    ids_ = sorted(vocab[t] for t in toks)
    g_tok.extend(ids_); g_off.append(len(g_tok))
V, Tn = len(vocab), len(g_tok)
assert V < 65536, V
if Tn % 2: g_tok.append(0)                                               # 4-byte pad
write_gz(out / "gloss.bin.gz", struct.pack("<4I", N, V, Tn, 0), g_off, g_tok)

for name, obj in [("synsets", rows), ("index", index), ("exc", exc), ("categories", cats)]:
    (out / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"{N} synsets, {len(index)} lemma keys, {len(exc)} irregular forms, {E} edges, gloss vocab {V}, gloss tokens {Tn}")