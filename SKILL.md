---
name: podcast-guest-kit
description: Score podcast guest fit and build a pitch pack — 3 pitch angles, outreach + follow-up emails, one-page guest brief, 15 interview questions, follow-up tracker — from a show's RSS feed (or recent episode titles) and a guest profile. Use when someone wants to pitch themselves as a podcast guest, evaluate whether a show is worth pitching, prep guest questions, or track podcast outreach. Works only from user-supplied targets; never scrapes contacts.
license: MIT
---

# Podcast Guest Kit

Turn a target podcast + a guest profile into a sendable pitch pack: a
transparent fit score, 3 pitch angles, outreach and follow-up emails, a
one-page guest brief, 15 interview questions, and a follow-up tracker.
The browser tool in this repo (`index.html` + `guest.js`) runs the same
workflow; this skill teaches an AI assistant to run it in conversation.
Both use the identical scoring.

## Workflow

1. **Gather the show** (ask only for what is missing; never invent shows):
   - Preferred: the show's RSS feed XML (the user pastes it), or
   - Manual: show name, recent episode titles/topics (one per line),
     audience description, approximate listeners per episode, latest
     episode date.
2. **Gather the guest profile**:
   - Name and title/role
   - Expertise topics (3–6, specific: "pricing digital products", not "business")
   - One-line hook — their story in a sentence, with a number if honest
   - Audience size (their own channels, approximate)
   - Past podcast appearances, if any
3. **Compute the fit score** with the formula below. Show the arithmetic
   and name which topics matched which episodes.
4. **Write 3 pitch angles.** Each: angle title, why *this show's*
   audience cares (cite a real recent episode), suggested episode title.
5. **Write the outreach email and the +7-day follow-up.** Short, specific,
   easy to say no to. Subjects under 60 characters.
6. **Produce the one-page guest brief**: bio built only from supplied
   facts, talking points per topic, recording-day logistics checklist.
7. **Generate 15 interview questions** from guest topics × show themes:
   3 opener, 4 deep-dive, 3 story, 3 practical, 2 closer — labelled.
8. **Start the tracker** as a table: Show, Contact date, Status,
   Follow-up date (= contact + 7 days), Notes. Offer it as CSV text.

## The fit formula (identical to `guest.js`)

```
fit = topic overlap (0–60) + audience match (0–20) + show recency (0–20)
```

- **Topic overlap:** a guest topic matches when a strict majority of its
  content words appear across the show's recent episode titles,
  descriptions and categories. Score = matched ÷ total guest topics × 60,
  rounded. ("Podcast sponsorships" does not match a show merely for
  containing the word "podcast".)
- **Audience match:** bands — Micro <1k · Small 1k–10k · Mid 10k–50k ·
  Large 50k–250k · Huge 250k+. Same band 20 · 1 apart 14 · 2 apart 8 ·
  3+ apart 3 · either size unknown 10 (neutral).
- **Show recency:** days since latest episode — ≤14 → 20 · ≤30 → 17 ·
  ≤60 → 13 · ≤90 → 9 · ≤180 → 5 · older → 2 · no date → 8.
- Verdicts: ≥75 Strong fit · ≥55 Good fit · ≥35 Possible fit · <35 Weak fit.

Worked example (the repo's fictional sample): guest Alex Rivera, topics
pricing digital products / solo founder marketing / building in public /
podcast sponsorships, audience 12,000 — vs "The Maker's Ledger", 8,500
listeners, latest episode 5 days ago. Three of four topics match recent
episodes → 3/4 × 60 = 45. Mid vs Small band, 1 apart → 14. Five days → 20.
**Fit = 79 (Strong fit).**

## Pitch and email rules

- Every angle must reference something real about the show: a named
  recent episode, its audience, or its stated theme. No generic flattery.
- Personalisation slots are filled only from supplied inputs. If the user
  has not actually listened to an episode, do not write "I loved your
  episode on…" — say what is true instead.
- One ask per email: "happy to send a one-page brief" beats a wall of
  links. The follow-up gives an easy, gracious no.
- Questions are starting points for a conversation, labelled by type;
  tell the host to follow the answers, not the list.

## Hard rules

- **No contact scraping, no email database, no invented contacts.** The
  user supplies every target show and every contact route. Never guess a
  host's email address or claim a contact exists.
- **No booking promises.** A high fit score means "worth pitching well",
  never "you will get booked". Say so plainly when presenting scores.
- **No fabricated credentials.** Bio, hook, audience size and past
  appearances come only from what the user supplied. If a number is
  missing, ask or omit — never fill it in.
- **No bulk outreach.** These drafts are for one show at a time,
  personalised. Refuse to turn them into a mass-mail template with
  merge-field spam; podcast hosts can tell, and it burns the guest's name.
- Respect a "no" or silence after one follow-up. The tracker exists so
  follow-ups are timely, not endless.
