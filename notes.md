# Notes for development

## Requirements

- [ ] Finds synonyms
- [ ] Can be filtered by word length
- [ ] Can be sorted or filtered by starting letter (UNDECIDED)
- [ ] Can be filtered by component letters (UNDECIDED)
- [ ] Can increase/decrease the search radius (MAYBE)
- [ ] Will still work when I don't have GitHub Pro
- [ ] Has a random word/phrase generator which biases towards common lengths in crosswords (MAYBE)
- [ ] Works on mobile
- [x] Works on mobile as a PWA (MAYBE, BUT REALLY WANT)
- [ ] Has a nice UI

## TODO

### Fundamental applicaiton

- [x] Set up basic application and workflows
- [x] Set up main home screen with no functionality
  - [x] Create favicon
  - [ ] FIX: apple ios favicon not loading
  - [x] Design site
  - [x] Implement design
  - [ ] Choose theme
  - [ ] Fix unexpected character error on input
- [ ] Get database downloaded and working
- [ ] Write and test calls to DB
- [ ] Get basic synonym finder working full stack
- [ ] Create filters on synonyms
  - [ ] Word length
  - [ ] Word length, including multiple words
  - [ ] Starting letter
  - [ ] Other letters? This feels a bit cheat-y

### Random word generator

- [ ] Set up database or API for this if existing doesn't work
- [ ] Create basic random word generator
- [ ] Define rules for frequency of word length
- [ ] Apply rules
- [ ] Write sampling tests

### Scribble space

To be refined...

## Databases

To begin with, I will use WordNet. This can separate meanings (like Word Hippo). I will add something else if the selection of words isn't good enough.

Alternatives include:

- DataMuse
- Moby Thesaurus II
- ConceptNet: Less direct. Probably used for games like Contexto

### WordNet notes

Open English WordNet is currently updated

Download as JSON

## Tech Stack

- Check the DB type
- React, Vite
- Progressive Web Application
