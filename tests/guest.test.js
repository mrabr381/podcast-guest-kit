'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const G = require('../guest.js');

const REF = '2026-12-10';

const FIXTURE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title><![CDATA[The Maker's Ledger]]></title>
    <description>Indie founders &amp; solo makers building small businesses.</description>
    <item>
      <title>Pricing your first digital product &amp; selling it</title>
      <description>From $9 to $49 — &lt;real&gt; numbers.</description>
      <category>pricing</category>
      <category>digital products</category>
      <pubDate>Sat, 05 Dec 2026 09:00:00 GMT</pubDate>
    </item>
    <item>
      <title>Marketing as a solo founder</title>
      <itunes:summary>No ad budget, no team &#8212; just channels that work.</itunes:summary>
      <itunes:keywords>solo founder, marketing</itunes:keywords>
      <pubDate>Sat, 28 Nov 2026 09:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`;

function sampleShow() {
  const show = G.parseRss(G.sampleRss(REF));
  show.audienceSize = G.SAMPLE_SHOW.audienceSize;
  return show;
}

// --- RSS parser ---

test('RSS parser extracts show title and description, decoding CDATA and entities', () => {
  const show = G.parseRss(FIXTURE_XML);
  assert.strictEqual(show.showName, "The Maker's Ledger");
  assert.strictEqual(show.description, 'Indie founders & solo makers building small businesses.');
});

test('RSS parser extracts episode titles, topics, and dates', () => {
  const show = G.parseRss(FIXTURE_XML);
  assert.strictEqual(show.episodes.length, 2);
  assert.strictEqual(show.episodes[0].title, 'Pricing your first digital product & selling it');
  assert.deepStrictEqual(show.episodes[0].topics, ['pricing', 'digital products']);
  assert.strictEqual(show.episodes[0].pubDate, '2026-12-05');
  assert.strictEqual(show.episodes[0].description, 'From $9 to $49 — <real> numbers.');
  // itunes:summary fallback + itunes:keywords as topics
  assert.ok(show.episodes[1].description.includes('channels that work'));
  assert.deepStrictEqual(show.episodes[1].topics, ['solo founder', 'marketing']);
});

test('RSS parser reads the bundled sample feed: 6 episodes', () => {
  const xml = fs.readFileSync(path.join(__dirname, '..', 'samples', 'sample-rss.xml'), 'utf8');
  const show = G.parseRss(xml);
  assert.strictEqual(show.showName, 'The Maker’s Ledger');
  assert.strictEqual(show.episodes.length, 6);
  assert.strictEqual(show.episodes[0].title, 'Pricing your first digital product without guessing');
});

test('manual show entry builds episodes from title lines', () => {
  const show = G.showFromManual({
    showName: 'Test Show',
    episodeTitles: 'First episode\n\nSecond episode\n',
    audienceDescription: 'Indie makers',
    audienceSize: '8,500',
    lastEpisodeDate: '2026-12-05'
  });
  assert.strictEqual(show.episodes.length, 2);
  assert.strictEqual(show.audienceSize, 8500);
  assert.strictEqual(show.description, 'Indie makers');
});

// --- Fit scoring ---

test('fit: sample guest scores 79 = 45 topic + 14 audience + 20 recency (hand-checked)', () => {
  // Hand check: 3 of 4 guest topics match episodes (podcast sponsorships does
  // not) -> 3/4 * 60 = 45. Guest 12,000 = Mid band, show 8,500 = Small band,
  // 1 band apart -> 14. Latest episode 5 days before 2026-12-10 -> 20.
  // 45 + 14 + 20 = 79.
  const fit = G.computeFit(sampleShow(), G.SAMPLE_GUEST, REF);
  assert.strictEqual(fit.breakdown[0].score, 45);
  assert.strictEqual(fit.breakdown[1].score, 14);
  assert.strictEqual(fit.breakdown[2].score, 20);
  assert.strictEqual(fit.total, 79);
  assert.strictEqual(fit.verdict, 'Strong fit');
  assert.deepStrictEqual(fit.unmatchedTopics, ['podcast sponsorships']);
});

test('fit: breakdown always sums to the total', () => {
  const fit = G.computeFit(sampleShow(), G.SAMPLE_GUEST, REF);
  const sum = fit.breakdown.reduce((a, b) => a + b.score, 0);
  assert.strictEqual(sum, fit.total);
  assert.ok(fit.total >= 0 && fit.total <= 100);
});

test('fit: full topic overlap scores 60/60 on topic factor', () => {
  const guest = { ...G.SAMPLE_GUEST, topics: ['pricing digital products', 'building in public'] };
  const fit = G.computeFit(sampleShow(), guest, REF);
  assert.strictEqual(fit.breakdown[0].score, 60);
});

test('fit: zero topic overlap scores 0 on topic factor and a low total', () => {
  const guest = { name: 'Dr. Rao', topics: ['astrophysics research', 'marine biology'], audienceSize: 900000 };
  const fit = G.computeFit(sampleShow(), guest, REF);
  assert.strictEqual(fit.breakdown[0].score, 0);
  assert.strictEqual(fit.matchedTopics.length, 0);
  assert.ok(fit.total <= 35, 'total should be low, got ' + fit.total);
});

test('fit: a two-word topic does not match on one shared word', () => {
  // "podcast sponsorships" must not match just because the feed says "podcast".
  const fit = G.computeFit(sampleShow(), { name: 'X', topics: ['podcast sponsorships'] }, REF);
  assert.strictEqual(fit.breakdown[0].score, 0);
});

test('fit: changing a guest topic changes the score', () => {
  const before = G.computeFit(sampleShow(), G.SAMPLE_GUEST, REF).total;
  const changed = { ...G.SAMPLE_GUEST, topics: ['pricing digital products', 'solo founder marketing', 'building in public', 'email newsletters'] };
  const after = G.computeFit(sampleShow(), changed, REF).total;
  assert.strictEqual(before, 79);
  assert.strictEqual(after, 94); // 4/4 topics -> 60 + 14 + 20
});

test('fit: dormant show scores low on recency', () => {
  const show = sampleShow();
  show.lastEpisodeDate = '2025-01-01';
  show.episodes = show.episodes.map(e => ({ ...e, pubDate: '' }));
  const fit = G.computeFit(show, G.SAMPLE_GUEST, REF);
  assert.strictEqual(fit.breakdown[2].score, 2);
});

test('fit: unknown audience size is neutral, not zero', () => {
  const fit = G.computeFit(sampleShow(), { name: 'X', topics: ['pricing digital products'] }, REF);
  assert.strictEqual(fit.breakdown[1].score, 10);
});

// --- Pitch angles ---

test('pitch angles: exactly 3, each referencing show themes', () => {
  const show = sampleShow();
  const fit = G.computeFit(show, G.SAMPLE_GUEST, REF);
  const angles = G.buildPitchAngles(show, G.SAMPLE_GUEST, fit);
  assert.strictEqual(angles.length, 3);
  angles.forEach(a => {
    assert.ok(a.title.length > 5);
    assert.ok(a.why.length > 40);
    assert.ok(a.episodeTitle.length > 5);
  });
  // Angles are built on matched topics and cite real episode titles.
  assert.strictEqual(angles[0].topic, 'pricing digital products');
  assert.ok(angles[0].why.includes('Pricing your first digital product without guessing'));
  assert.ok(angles.some(a => a.why.includes('Indie founders')));
});

// --- Emails ---

test('emails contain guest name, show name and hook; subjects ≤ 60 chars', () => {
  const show = sampleShow();
  const fit = G.computeFit(show, G.SAMPLE_GUEST, REF);
  const angles = G.buildPitchAngles(show, G.SAMPLE_GUEST, fit);
  const { outreach, followUp } = G.buildEmails(show, G.SAMPLE_GUEST, fit, angles);
  [outreach, followUp].forEach(e => {
    assert.ok(e.subject.length <= 60, 'subject too long: ' + e.subject);
    assert.ok(e.body.includes('Alex Rivera'));
    assert.ok(e.body.includes('The Maker’s Ledger'));
  });
  assert.ok(outreach.body.includes('$29 spreadsheet template'));
  assert.ok(outreach.body.includes('Pricing your first digital product without guessing'));
  assert.ok(followUp.body.includes('12,000'));
});

test('email subjects stay ≤ 60 chars even with very long names', () => {
  const show = { showName: 'The Extremely Long Named Independent Business Podcast Show', episodes: [], description: '' };
  const guest = { name: 'Alexandria Featherstonehaugh', topics: ['international podcast sponsorship strategy'] };
  const fit = G.computeFit(show, guest, REF);
  const angles = G.buildPitchAngles(show, guest, fit);
  const { outreach, followUp } = G.buildEmails(show, guest, fit, angles);
  assert.ok(outreach.subject.length <= 60, outreach.subject);
  assert.ok(followUp.subject.length <= 60, followUp.subject);
});

// --- Guest brief ---

test('guest brief has bio, talking points per topic, and logistics checklist', () => {
  const show = sampleShow();
  const fit = G.computeFit(show, G.SAMPLE_GUEST, REF);
  const brief = G.buildGuestBrief(show, G.SAMPLE_GUEST, fit);
  assert.ok(brief.bio.includes('Alex Rivera'));
  assert.ok(brief.bio.includes('Solo Build Weekly'));
  assert.strictEqual(brief.talkingPoints.length, 4);
  assert.ok(brief.talkingPoints[0].includes('Pricing your first digital product'));
  assert.ok(brief.logistics.length >= 6);
});

// --- Questions ---

test('questions: exactly 15 with the full category mix', () => {
  const show = sampleShow();
  const fit = G.computeFit(show, G.SAMPLE_GUEST, REF);
  const q = G.buildQuestions(show, G.SAMPLE_GUEST, fit);
  assert.strictEqual(q.length, 15);
  const counts = {};
  q.forEach(x => { counts[x.category] = (counts[x.category] || 0) + 1; });
  assert.deepStrictEqual(counts, { Opener: 3, 'Deep-dive': 4, Story: 3, Practical: 3, Closer: 2 });
  q.forEach(x => assert.ok(x.text.length > 20));
});

test('questions change when guest topics change', () => {
  const show = sampleShow();
  const a = G.buildQuestions(show, G.SAMPLE_GUEST, G.computeFit(show, G.SAMPLE_GUEST, REF));
  const guest2 = { ...G.SAMPLE_GUEST, topics: ['email newsletters', 'productized services'] };
  const b = G.buildQuestions(show, guest2, G.computeFit(show, guest2, REF));
  assert.notDeepStrictEqual(a.map(x => x.text), b.map(x => x.text));
  assert.ok(b.some(x => x.text.includes('email newsletters')));
});

// --- Tracker ---

test('tracker follow-up is contact date + 7 days, across a month boundary', () => {
  assert.strictEqual(G.addDays('2026-01-28', 7), '2026-02-04');
  assert.strictEqual(G.addDays('2026-12-30', 7), '2027-01-06');
  const row = G.makeTrackerRow('The Maker’s Ledger', '2026-01-28', 'Pitched', 'note');
  assert.strictEqual(row.followUpDate, '2026-02-04');
  const blank = G.makeTrackerRow('X', '', 'Bogus status', '');
  assert.strictEqual(blank.followUpDate, '');
  assert.strictEqual(blank.status, 'To contact');
});

test('tracker CSV has the right shape and escapes commas/quotes', () => {
  const rows = [
    G.makeTrackerRow('The Maker’s Ledger', '2026-12-10', 'Pitched', 'Sent "pricing" angle, brief attached'),
    G.makeTrackerRow('Solo Build Weekly', '2026-12-01', 'Follow-up due', '')
  ];
  const csv = G.trackerToCsv(rows);
  const lines = csv.split('\n');
  assert.strictEqual(lines[0], 'Show,Contact date,Status,Follow-up date,Notes');
  assert.strictEqual(lines.length, 3);
  assert.ok(lines[1].includes('2026-12-17'));
  assert.ok(lines[1].includes('"Sent ""pricing"" angle, brief attached"'));
  assert.ok(lines[2].startsWith('Solo Build Weekly,2026-12-01,Follow-up due,2026-12-08'));
});
