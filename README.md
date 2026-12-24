# Cryptic crossword helper

An application for helping with solving cryptic crosswords. Currently this inludes:

- A synonym finder which can be filtered by word length
- A random word generator for helping with clue creation

It is planned to include in future:

- An anagram helper

Words for the thesaurus are taken from English Wordnet 2026.

Words for the random word generator are taken from the UK Advanced Cryptic Dictionary, as written in [github.com/pbevin/lexicon](https://github.com/pbevin/lexicon)

## Running the application

The application is hosted at [lilwenqn.github.io/cryptic-helper](https://lilwenqn.github.io/cryptic-helper/)

The dev site is hosted at [lilwenqn.github.io/cryptic-helper/dev](https://lilwenqn.github.io/cryptic-helper/dev/)

To run the application locally, run `npm run dev`. To install packages before this, run `npm run ci`.

## Generating JSON data

Run `python3 generate-db.py <source-location>` from the scripts/ directory. The source file should be a compressed xml.

The 2026 source can be downloaded here: [English WordNet 2026 XML download](https://github.com/globalwordnet/english-wordnet/releases/download/2026-edition/english-wordnet-2026.xml.gz)

To see all releases, go to [English WordNet releases](https://github.com/globalwordnet/english-wordnet/releases/)

**The script will overwrite any existing data.**
