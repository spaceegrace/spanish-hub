# Spanish Practice Hub

Free, endless Spanish drills for Spanish 1–3, plus slang and sayings from across the Spanish-speaking world. It's a static site: plain HTML, CSS and JavaScript, with no build step and no dependencies.

| Page | Level | What's covered |
|---|---|---|
| [`spanish1.html`](spanish1.html) | Beginner | Vocabulary (colors, animals, food, family, home, clothing), common phrases, numbers 0–100, days & months, el/la, question words, gustar, present tense (regular, irregular, stem-changing) |
| [`spanish2.html`](spanish2.html) | Intermediate | Weather, travel, tech, emotions & sports vocab, preterite (regular, spelling-change, irregular), imperfect, preterite vs. imperfect, reflexive verbs, direct & indirect object pronouns, ser vs. estar, comparatives, tú commands, por vs. para |
| [`spanish3.html`](spanish3.html) | Advanced | Work, environment, health & idiom vocab, future & conditional, present & imperfect subjunctive, present & past perfect, usted/ustedes commands, double object pronouns, relative pronouns, si clauses, passive/impersonal se |
| [`spanish-slang.html`](spanish-slang.html) | Culture | Slang and dichos from Mexico, Spain, Colombia, Argentina, Cuba and the Dominican Republic, plus a "Which country?" game |

## Features

- **Type or choose.** Production questions (English → Spanish, conjugations) are typed and checked automatically. Recognition questions (Spanish → English, ser/estar, por/para) are multiple choice.
- **Accent-aware checking.** Answers ignore capitalization and punctuation (¿?¡!). A missing accent counts as "almost". Accent buttons (á é í ó ú ü ñ ¿ ¡) sit under the input, and there's a setting to relax accent checking.
- **Progressive hints.** Each hint gets more specific, ending with a fill-in-the-blanks mask (`h _ _ _ ó`).
- **Review queue.** Missed problems come back 3–6 questions later.
- **Saved progress.** Stats, per-topic accuracy, chosen topics and settings are stored in `localStorage`. The hub shows progress for each level.
- **"Only my weakest"** picks the three topics with the lowest accuracy.
- **Flashcard mode** keeps the original self-graded flow.
- **Pronunciation.** 🔊 reads the Spanish aloud with the browser's built-in speech synthesis.
- **Keyboard shortcuts:** <kbd>Enter</kbd> check / next, <kbd>H</kbd> hint, <kbd>A</kbd> give up, <kbd>S</kbd> skip, <kbd>1</kbd>–<kbd>4</kbd> choose, <kbd>P</kbd> listen.
- Works on mobile, respects reduced-motion settings, and is screen-reader friendly (live region, labelled controls).

## Running it

Open `index.html` in a browser, or serve the folder with any static host (GitHub Pages works out of the box: Settings → Pages → deploy from `main`).

## Project layout

```
index.html            hub page with per-level progress
spanish1.html         level pages: data + problem generators only
spanish2.html
spanish3.html
spanish-slang.html
assets/style.css      shared styles
assets/drill.js       shared drill engine (UI, checking, stats, review queue, speech)
```

## Adding content

Each level page lists its word banks and generator functions, then calls `Drill.init`. To add a vocabulary topic, add a bank of `[spanish, english]` pairs and register it:

```js
const jobs = [["el médico / la médica", "doctor"], ["el bombero", "firefighter"]];
// ...inside Drill.init({ topics: { ... } })
jobs: { label: "Vocab: Jobs", gens: [() => vocab(jobs, "Jobs")] },
```

Alternatives can be written as `a / b`, and gendered forms as `cansado/a`; both are accepted when typed. A custom generator returns an object like:

```js
{
  category: "Grammar · Something",
  prompt: 'Fill in: <span class="es">Yo ___ (hablar).</span>',
  hints: ["first hint", "more specific hint"],
  answer: "hablo",
  accept: ["hablo", "yo hablo"],   // optional, typed answers to accept
  choices: ["hablo", "habla"],     // optional, makes it multiple choice
  note: "Extra explanation shown after answering",  // optional
  say: "...", sayAnswer: "yo hablo" // optional, text for the 🔊 button
}
```

Conjugations use the five persons (yo, tú, él/ella/usted, nosotros, ellos/ellas/ustedes); vosotros is not drilled.

¡Buena suerte!
