# Recommended stack

**Vite + React + TypeScript, styled with Tailwind CSS, deployed to GitHub Pages via GitHub Actions. Synonym data is a static JSON file in the repo, loaded and indexed client-side.**

I'm confident in the overall shape. I flag below where I'm less certain.

## Core choices

### Vite + React + TypeScript

- Vite gives a near-instant dev server and a one-command static build, which suits GitHub Pages. There's no server-side rendering to configure, and you don't need one: it's a private tool with no SEO requirements.
- React suits your potential anagram feature. Draggable, reorderable letter tiles are a state-driven UI problem, and React has the best library support for that (e.g. `dnd-kit`, or just pointer events). As a .NET developer, you'll find TypeScript's type system familiar, and React's component model is straightforward to pick up.
- A plain `npm create vite@latest -- --template react-ts` gets you started in under a minute.

### Tailwind CSS

- Fast to build responsive layouts without context-switching between files, and the mobile-first breakpoints map well to your "desktop and mobile" requirement.
- Tailwind v4 integrates with Vite via a single plugin. I'd verify the current setup steps in the docs, as they've changed between major versions.

### GitHub Pages + GitHub Actions

- Matches your "no infrastructure" constraint. Vite's docs include a ready-made workflow for this.
- One gotcha: if the site lives at `username.github.io/repo-name/`, you must set `base: '/repo-name/'` in `vite.config.ts` or assets will 404.
- Note that GitHub Pages on a private repo requires a paid plan. A public repo is free. Check this against your situation.

## The data question (the most important decision)

This will matter more to the product's quality than any framework choice. A few points:

**Data source.** I'm not certain which datasets are best or how they're currently licensed, so please verify licences yourself. Candidates:

- **WordNet** (Princeton): free, permissive licence, well structured around synsets. Good coverage but sometimes too "dictionary-like" for crossword clues.
- **Moby Thesaurus**: large, with many loose associations, which is often *better* for crosswords. Public domain as far as I know, but confirm.
- Crossword-specific clue/answer lists exist too, but licensing varies and I can't vouch for them.

Combining sources is probably worth it. Crosswords lean on loose, lateral connections that strict thesauri miss.

**Delivery.** Preprocess the raw data into a compact JSON file at build time (a small Node/TypeScript script), then load it in the browser.

- A thesaurus of this kind is likely several MB uncompressed. GitHub Pages serves with gzip, so transfer size will be much smaller, but I haven't measured this for your data. Test it.
- At 1-3 users, one-off load time is a non-issue after the first visit if you cache it (a service worker or just HTTP caching).
- Filtering (word length, letter patterns like `C_O__W_RD`) is trivial client-side and instant, which is great UX. A pattern filter with wildcards is probably the single most useful crossword feature, and it's easy with regex.

**Search.** For prefix/typo-tolerant lookup, **Fuse.js** or **MiniSearch** work well. For an exact headword lookup, a plain `Map` is enough and faster. I'd start with the `Map` and add fuzzy search only if you find yourself mistyping.

## Alternatives

| Choice      | Alternative                        | When to prefer it                                                                                                            |
|-------------|------------------------------------|------------------------------------------------------------------------------------------------------------------------------|
| React       | **Svelte/SvelteKit**               | Less boilerplate and arguably nicer for small apps. Smaller ecosystem for drag-and-drop.                                     |
| React       | **Vue**                            | Gentle learning curve; also fine.                                                                                            |
| React       | **Blazor WebAssembly**             | Lets you stay in C#, but you've asked for TypeScript, and the payload is larger. Mentioning it only for completeness.        |
| Tailwind    | **Plain CSS / CSS Modules**        | If you dislike utility classes. Fine at this scale.                                                                          |
| Static JSON | **SQLite in the browser (sql.js)** | If the dataset needs relational queries. Probably overkill here.                                                             |
| Static JSON | **External API**                   | Only if the data is too large to ship. You've said you may change, so keep data access behind a small interface (see below). |
| Vite        | **Astro**                          | Great for content sites, but less natural for an interactive app.                                                            |

## Architecture suggestion for your "may change database" concern

Define a TypeScript interface, e.g. `ThesaurusService { getSynonyms(word: string): Promise<string[]> }`, and write one implementation backed by the JSON. If you later switch to an API, you swap the implementation and nothing else changes. It's the same dependency-inversion habit you'd use in .NET, and cheap to do up front. Make the interface `async` from the start even though the JSON lookup is synchronous.

## Other recommendations

- **Make it a PWA** (via `vite-plugin-pwa`). Family members can "install" it to their phone home screen, and it works offline. This is a notable UX win for very little effort, though I'd treat it as a phase-two addition.
- **Testing:** Vitest (integrates with Vite) for the filtering and anagram logic. Skip heavy end-to-end tooling for a project this size.
- **Anagram helper:** the solving logic (finding words from a letter multiset) is simple with sorted-letter keys. The shuffle-tiles UI is the harder part; prototype the interaction on a phone early, since touch drag behaviour is where web UIs most often feel bad.

## Caveats

- I haven't checked current versions of these tools, so confirm setup steps against their docs, as Tailwind and Vite configuration in particular change between major releases.
- Dataset quality is the biggest risk to the "user experience is very important" goal, and I can't tell you without testing which source will feel best for crosswords. I'd suggest spending your first session prototyping with a couple of datasets before building any UI.

Want me to sketch the project structure or the data-preprocessing script next?
