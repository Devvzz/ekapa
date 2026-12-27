# Ekapa

A learning app in Albanian for grades 6 to 12. *E kapa* means "I got it". Try it: https://ekapa.vercel.app

- 353 lessons with 1,775 quiz questions and 718 harder ones in 15 subjects. The topics follow the official Albanian school programmes for 2026-27.
- A hint before the answer: in every lesson quiz you can ask for a hint, taken from the lesson. It needs no AI.
- Practice exams, flashcards, games, a daily quiz and a list of your own mistakes. Works without internet after the first visit.
- With an AI key: take a photo of an exercise and get a hint, steps with reasons, or a check of your own solution. A small calculator repeats the numbers of the AI. **These AI tools are off on the public website.**

## Honest status

This is a first test version by one student. Claude (AI) wrote most of the code and the first version of the lessons and questions. No teacher has checked the lessons yet. The AI tools have only been tested with a stand-in AI and test pages, not with real textbook pages.

## Run it

Node 22 or newer.

```
npm install
npm run build:web
npm start
```

Then open http://localhost:8080. Without a key everything works except the AI. For the AI, copy `.env.example` to `.env` and add your own key there.

## Tests

`npm test` runs the unit tests. `npm run build` and `npm run e2e` test the app in Edge or Chrome, `npm run e2e:web` the website with its server. They use a stand-in AI, so they cost nothing.

## Where things are

- `src/content`: the lessons as plain text files, and the code that reads them
- `src/lib`, `src/screens`: the app
- `server`: the small server with daily limits and a money cap, for one computer or for Vercel

The old working name was Mëso, so `meso` still appears in a few places, for example in saved progress. Changing it would delete the progress of people who already use the app.

Made by Devis Hila, Shkodër. No licence has been chosen yet, so please ask before you reuse it.
