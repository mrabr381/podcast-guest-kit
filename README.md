![Podcast Guest Kit](assets/hero.svg)

[![CI](https://github.com/mrabr381/podcast-guest-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/mrabr381/podcast-guest-kit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/mrabr381/podcast-guest-kit?style=social)](https://github.com/mrabr381/podcast-guest-kit)
[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/muhammadabubakar)

# Podcast Guest Kit — Fit Score, Pitch Angles & Outreach Emails

**Paste a podcast's RSS feed and a guest profile — get a fit score, 3 pitch angles, outreach emails, a guest brief, 15 interview questions, and a follow-up tracker. No contact database, no scraping.**

**Live demo:** https://mrabr381.github.io/podcast-guest-kit/

![Demo — changing a guest topic moves the fit score from 79 to 94 and regenerates the questions](assets/demo.gif)

## What it is

Indie podcast hosts need guests; authors, founders and creators need
podcast appearances. Paid podcast databases own contact discovery — but
the workflow *after* you have a target show is wide open, and that is
what this kit does. You supply the targets; the kit turns each one into a
pitch pack:

1. **Fit score (0–100)** — topic overlap between the show's recent
   episodes and the guest's expertise, audience-size band match, and how
   recently the show published. Per-factor breakdown, arithmetic shown.
2. **3 pitch angles** — each with why *this show's* audience cares
   (citing a real recent episode) and a suggested episode title.
3. **Outreach + follow-up emails** — short, personalised from your
   inputs, subjects under 60 characters, follow-up timed for +7 days.
4. **One-page guest brief** — bio built from your inputs, talking
   points, recording-day logistics checklist. Print to PDF and attach.
5. **15 interview questions** — guest topics × show themes, labelled
   opener / deep-dive / story / practical / closer.
6. **Outreach tracker** — editable table (show, contact date, status,
   follow-up date auto-filled at +7 days, notes) with CSV export.

Show data comes from a pasted RSS feed (episode titles, categories and
dates are parsed locally) or manual entry: show name, recent episode
titles, audience description, latest episode date. Everything runs in
your browser. No account, no upload, no server.

## What you get — real sample output

The demo preloads a fictional sample: the indie business podcast **The
Maker's Ledger** (6 recent episodes, ~8,500 listeners) and guest **Alex
Rivera**, a creator-tools author (12,000 audience) whose topics are
pricing digital products, solo founder marketing, building in public,
and podcast sponsorships.

Its generated fit score:

| Factor | Score | Why |
|---|---:|---|
| Topic overlap | 45 / 60 | 3 of 4 topics match recent episodes; "podcast sponsorships" is not covered yet |
| Audience match | 14 / 20 | Guest Mid band (10k–50k) vs show Small band (1k–10k) — 1 band apart |
| Show recency | 20 / 20 | Latest episode 5 days ago |
| **Total** | **79 / 100** | **Strong fit** |

Pitch angle 1 it generates:

> **The pricing digital products playbook, step by step**
>
> Why this audience cares: Recent episodes already circle this —
> "Pricing your first digital product without guessing" proves the
> audience cares. A practical, numbers-first walkthrough of pricing
> digital products gives listeners (Indie founders and solo makers
> building small, profitable businesses — real revenue numbers, no
> hustle theatre.) something they can apply the same week.
>
> Suggested episode title: *Pricing digital products: the step-by-step playbook*

And the outreach email opens:

> Subject: Guest idea for The Maker's Ledger: pricing digital products
>
> Hi The Maker's Ledger team,
>
> I am Alex Rivera, creator-tools author and solo founder. Your episode
> "Pricing your first digital product without guessing" is exactly the
> conversation my work sits next to, which is why I am writing…

Change "podcast sponsorships" to "email newsletters" in the demo (an
episode covers it) and the score moves to 94 while the questions
regenerate around the new topic.

## How the fit score works

```
fit = topic overlap (0–60) + audience match (0–20) + show recency (0–20)
```

- **Topic overlap:** a guest topic matches when a strict majority of its
  content words appear across the show's recent episode titles,
  descriptions and categories. Score = matched ÷ total topics × 60. So
  "podcast sponsorships" does not match a show merely for containing the
  word "podcast".
- **Audience match:** bands — Micro <1k · Small 1k–10k · Mid 10k–50k ·
  Large 50k–250k · Huge 250k+. Same band 20 · 1 apart 14 · 2 apart 8 ·
  3+ apart 3 · either size unknown 10 (neutral, and the tool says so).
- **Show recency:** days since the latest episode — ≤14 → 20 · ≤30 → 17 ·
  ≤60 → 13 · ≤90 → 9 · ≤180 → 5 · older → 2 · no date → 8.
- Verdicts: ≥75 Strong fit · ≥55 Good fit · ≥35 Possible fit · <35 Weak fit.

The score is a planning aid for deciding where to spend pitch effort —
not a booking prediction.

## Honest limits

- **No contact database and no scraping.** You find the shows and the
  contact routes yourself; the kit never guesses a host's email.
- **No booking guarantee.** A high fit score means "worth pitching
  well". Hosts say no for timing and taste reasons no score can see.
- **Questions are starting points.** They are generated from your
  topics and the show's themes — a good host follows the answers, not
  the list.
- **Personalise honestly.** The emails fill slots from your inputs;
  add one genuine line about an episode you actually heard, and never
  send these in bulk.
- **The sample is fictional.** The Maker's Ledger and Alex Rivera are
  invented so you can see real output shapes without real people's data.
- RSS parsing covers standard podcast feeds (titles, descriptions,
  categories, iTunes keywords/summaries, CDATA and entities). A feed
  with no episode dates gets a cautious recency score, labelled as such.

## Use it

- **Browser:** open the [live demo](https://mrabr381.github.io/podcast-guest-kit/)
  or clone the repo and open `index.html`. No build step, no dependencies.
- **As an AI skill:** [`SKILL.md`](SKILL.md) teaches an assistant the same
  workflow — same formula, same hard rules (no scraping, no booking
  promises, personalise honestly).
- **Samples:** [`samples/sample-rss.xml`](samples/sample-rss.xml) and
  [`samples/sample-profile.json`](samples/sample-profile.json).
- **Tests:** `npm test` — 20 known-answer tests (RSS parsing incl.
  CDATA/entities, fit fixtures, email/question/tracker/CSV checks).

## Tech

Plain HTML/CSS/JS. `guest.js` is pure logic shared by the page and the
Node test suite; `app.js` is the UI wiring. No network calls, no build
step, works from `file://`.

---

If this saved you an afternoon of pitch prep, a star helps other indie
hosts and guests find it.

★ [Star on GitHub](https://github.com/mrabr381/podcast-guest-kit) · ☕ [Buy me a coffee](https://www.buymeacoffee.com/muhammadabubakar)

MIT © Muhammad AbuBakar Azam
