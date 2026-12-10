// Pure podcast-guest workflow logic — no DOM, no storage, no network.
// Shared by the browser (window.GuestKit) and Node tests.
//
// Fit score (0–100), three transparent factors:
//   Topic overlap   0–60  share of the guest's expertise topics that the
//                         show's recent episodes actually cover
//   Audience match  0–20  guest audience band vs show audience band
//   Show recency    0–20  days since the show's latest episode
// The score is a planning aid, not a booking prediction.
'use strict';

var STOPWORDS = {};
('a an the and or of to in on for with without your you i me my we our it its this that ' +
 'is are was were be been how what why when where who whom which into from at by as ' +
 'about over under more most less than then so such no not only own same too very can ' +
 'will just should now episode podcast show interview talk talks talking')
  .split(' ').forEach(function (w) { STOPWORDS[w] = true; });

function decodeEntities(s) {
  return String(s == null ? '' : s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(parseInt(n, 10)); })
    .replace(/&#x([0-9a-fA-F]+);/g, function (m, n) { return String.fromCharCode(parseInt(n, 16)); })
    .replace(/&amp;/g, '&');
}

function stripTags(s) {
  // Protect CDATA content first, strip real markup, then decode entities —
  // so "&lt;real&gt;" in a description survives as literal text.
  var protectedText = String(s == null ? '' : s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, function (m, inner) {
    return inner.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  });
  return decodeEntities(protectedText.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

// Light stemming: lowercase alphanumerics, drop stopwords, trim a trailing
// plural "s" so "products" matches "product".
function tokenize(text) {
  var out = [];
  String(text == null ? '' : text).toLowerCase().replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/).forEach(function (w) {
      if (!w || STOPWORDS[w]) return;
      if (w.length > 3 && w.charAt(w.length - 1) === 's') w = w.slice(0, -1);
      if (!STOPWORDS[w]) out.push(w);
    });
  return out;
}

function tokenSet(text) {
  var set = {};
  tokenize(text).forEach(function (t) { set[t] = true; });
  return set;
}

// A guest topic matches a body of show text when a strict majority of the
// topic's content words appear in it (so "podcast sponsorships" does not
// match a show merely for containing the word "podcast").
function topicMatchesText(topic, set) {
  var toks = tokenize(topic);
  if (!toks.length) return false;
  var hit = 0;
  toks.forEach(function (t) { if (set[t]) hit++; });
  return hit * 2 > toks.length;
}

// --- RSS parsing (regex-based: works identically in browser and Node) ---

function tagText(block, tag) {
  var re = new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i');
  var m = block.match(re);
  return m ? stripTags(m[1]) : '';
}

function parseRss(xml) {
  var text = String(xml == null ? '' : xml);
  var channelMatch = text.match(/<channel[^>]*>([\s\S]*?)<item[\s>]/i) ||
    text.match(/<channel[^>]*>([\s\S]*?)<\/channel>/i);
  var channelHead = channelMatch ? channelMatch[1] : text;
  var episodes = [];
  var itemRe = /<item[^>]*>([\s\S]*?)<\/item>/gi;
  var m;
  while ((m = itemRe.exec(text)) !== null) {
    var block = m[1];
    var cats = [];
    var catRe = /<category[^>]*>([\s\S]*?)<\/category>/gi;
    var c;
    while ((c = catRe.exec(block)) !== null) cats.push(stripTags(c[1]));
    var keywords = tagText(block, 'itunes:keywords');
    if (keywords) keywords.split(',').forEach(function (k) { if (k.trim()) cats.push(k.trim()); });
    var pub = tagText(block, 'pubDate');
    var d = pub ? new Date(pub) : null;
    episodes.push({
      title: tagText(block, 'title'),
      description: tagText(block, 'description') || tagText(block, 'itunes:summary'),
      topics: cats,
      pubDate: d && !isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : ''
    });
  }
  return {
    showName: tagText(channelHead, 'title'),
    description: tagText(channelHead, 'description') || tagText(channelHead, 'itunes:summary'),
    episodes: episodes
  };
}

// Build the show object from manual entry (name + one episode title per line).
function showFromManual(input) {
  var episodes = String(input.episodeTitles || '').split('\n')
    .map(function (t) { return t.trim(); }).filter(Boolean)
    .map(function (t) { return { title: t, description: '', topics: [], pubDate: '' }; });
  return {
    showName: String(input.showName || '').trim(),
    description: String(input.audienceDescription || '').trim(),
    audienceSize: num(input.audienceSize),
    lastEpisodeDate: String(input.lastEpisodeDate || '').trim(),
    episodes: episodes
  };
}

function num(v) {
  var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, ''));
  return isNaN(n) ? 0 : n;
}

function splitList(v) {
  if (Array.isArray(v)) return v.map(function (x) { return String(x).trim(); }).filter(Boolean);
  return String(v == null ? '' : v).split(/[;\n]/)
    .map(function (x) { return x.trim(); }).filter(Boolean);
}

function normalizeGuest(g) {
  g = g || {};
  return {
    name: String(g.name || '').trim(),
    title: String(g.title || '').trim(),
    topics: splitList(g.topics),
    audienceSize: num(g.audienceSize),
    pastAppearances: splitList(g.pastAppearances),
    hook: String(g.hook || '').trim(),
    bio: String(g.bio || '').trim()
  };
}

function showText(show) {
  var parts = [show.showName || '', show.description || ''];
  (show.episodes || []).forEach(function (e) {
    parts.push(e.title || '', e.description || '', (e.topics || []).join(' '));
  });
  return parts.join(' ');
}

function latestEpisodeDate(show) {
  if (show.lastEpisodeDate) return show.lastEpisodeDate;
  var best = '';
  (show.episodes || []).forEach(function (e) { if (e.pubDate && e.pubDate > best) best = e.pubDate; });
  return best;
}

// --- Fit scoring ---

var AUDIENCE_BANDS = [
  { max: 1000, label: 'Micro (under 1k)' },
  { max: 10000, label: 'Small (1k–10k)' },
  { max: 50000, label: 'Mid (10k–50k)' },
  { max: 250000, label: 'Large (50k–250k)' },
  { max: Infinity, label: 'Huge (250k+)' }
];

function audienceBand(n) {
  n = num(n);
  if (!n) return -1;
  for (var i = 0; i < AUDIENCE_BANDS.length; i++) if (n < AUDIENCE_BANDS[i].max) return i;
  return AUDIENCE_BANDS.length - 1;
}

function audienceScore(guestSize, showSize) {
  var g = audienceBand(guestSize), s = audienceBand(showSize);
  if (g < 0 || s < 0) return { score: 10, note: 'Audience size unknown on one side — neutral 10/20. Add both sizes for a real match read.' };
  var diff = Math.abs(g - s);
  var score = diff === 0 ? 20 : diff === 1 ? 14 : diff === 2 ? 8 : 3;
  return {
    score: score,
    note: 'Guest band: ' + AUDIENCE_BANDS[g].label + ' · Show band: ' + AUDIENCE_BANDS[s].label +
      (diff === 0 ? ' — same band.' : ' — ' + diff + ' band' + (diff > 1 ? 's' : '') + ' apart.')
  };
}

function recencyScore(lastDate, referenceDate) {
  if (!lastDate) return { score: 8, days: null, note: 'No episode date available — cautious 8/20. Add the latest episode date for a real recency read.' };
  var ref = referenceDate ? new Date(referenceDate) : new Date();
  var last = new Date(lastDate);
  var days = Math.floor((ref.getTime() - last.getTime()) / 86400000);
  if (isNaN(days)) return { score: 8, days: null, note: 'Episode date could not be read — cautious 8/20.' };
  var score = days <= 14 ? 20 : days <= 30 ? 17 : days <= 60 ? 13 : days <= 90 ? 9 : days <= 180 ? 5 : 2;
  return {
    score: score, days: days,
    note: 'Latest episode ' + Math.max(days, 0) + ' day' + (days === 1 ? '' : 's') + ' ago' +
      (days <= 30 ? ' — the show is actively publishing.' : days <= 90 ? ' — publishing has slowed.' : ' — the show may be dormant; check before pitching.')
  };
}

function computeFit(show, guest, referenceDate) {
  show = show || {};
  guest = normalizeGuest(guest);
  var set = tokenSet(showText(show));
  var matched = [], unmatched = [];
  guest.topics.forEach(function (t) {
    (topicMatchesText(t, set) ? matched : unmatched).push(t);
  });
  var topicScore = guest.topics.length
    ? Math.round((matched.length / guest.topics.length) * 60) : 0;
  var aud = audienceScore(guest.audienceSize, show.audienceSize);
  var rec = recencyScore(latestEpisodeDate(show), referenceDate);
  var total = topicScore + aud.score + rec.score;
  var verdict = total >= 75 ? 'Strong fit' : total >= 55 ? 'Good fit' : total >= 35 ? 'Possible fit' : 'Weak fit';
  // Per-topic episode evidence, for pitch angles.
  var topicEpisodes = {};
  guest.topics.forEach(function (t) {
    topicEpisodes[t] = (show.episodes || []).filter(function (e) {
      return topicMatchesText(t, tokenSet([e.title, e.description, (e.topics || []).join(' ')].join(' ')));
    }).map(function (e) { return e.title; });
  });
  return {
    total: total,
    verdict: verdict,
    breakdown: [
      { factor: 'Topic overlap', score: topicScore, max: 60,
        note: guest.topics.length
          ? matched.length + ' of ' + guest.topics.length + ' guest topics appear in recent episodes' +
            (matched.length ? ': ' + matched.join('; ') + '.' : '.') +
            (unmatched.length ? ' Not covered yet: ' + unmatched.join('; ') + '.' : '')
          : 'No guest topics supplied yet.' },
      { factor: 'Audience match', score: aud.score, max: 20, note: aud.note },
      { factor: 'Show recency', score: rec.score, max: 20, note: rec.note }
    ],
    matchedTopics: matched,
    unmatchedTopics: unmatched,
    topicEpisodes: topicEpisodes
  };
}

// --- Pitch angles ---

function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }

function buildPitchAngles(show, guest, fit) {
  guest = normalizeGuest(guest);
  var pool = (fit && fit.matchedTopics.length ? fit.matchedTopics : guest.topics).slice();
  while (pool.length < 3 && guest.topics.length) pool.push(guest.topics[pool.length % guest.topics.length]);
  var audience = (show.description || 'the show’s listeners').trim();
  var templates = [
    {
      title: function (t) { return 'The ' + t + ' playbook, step by step'; },
      why: function (t, ep) {
        return 'Recent episodes already circle this — ' + (ep ? '“' + ep + '” proves the audience cares' : 'the theme runs through the back catalogue') +
          '. A practical, numbers-first walkthrough of ' + t + ' gives listeners (' + audience + ') something they can apply the same week.';
      },
      episode: function (t) { return cap(t) + ': the step-by-step playbook'; }
    },
    {
      title: function (t) { return 'What most people get wrong about ' + t; },
      why: function (t, ep) {
        return (ep ? 'After “' + ep + '”, listeners have the basics — the natural next episode is the mistakes.' :
          'The audience knows the basics; the mistakes episode is the one they share.') +
          ' ' + cap(guest.name || 'The guest') + ' can name the costly errors in ' + t + ' from direct experience, which is exactly the honest, specific conversation this audience (' + audience + ') rewards.';
      },
      episode: function (t) { return 'The expensive mistakes in ' + t + ' (and how to skip them)'; }
    },
    {
      title: function (t) { return 'From zero: a real story of ' + t; },
      why: function (t, ep) {
        return 'Story episodes travel furthest. ' + (guest.hook ? 'The hook — “' + guest.hook + '” — is a before/after the audience can retell.' :
          'A concrete before/after story gives the audience something to retell.') +
          (ep ? ' It pairs naturally with “' + ep + '”.' : '') + ' Listeners (' + audience + ') get the decisions, the numbers, and what nearly went wrong.';
      },
      episode: function (t) { return 'How I actually did it: ' + t + ' from zero'; }
    }
  ];
  return templates.map(function (tpl, i) {
    var topic = pool[i] || 'your core topic';
    var eps = (fit && fit.topicEpisodes[topic]) || [];
    return {
      title: tpl.title(topic),
      topic: topic,
      why: tpl.why(topic, eps[0]),
      episodeTitle: tpl.episode(topic)
    };
  });
}

// --- Emails ---

function subjectLine(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (s.length <= 60) return s;
  var cut = s.slice(0, 57);
  var sp = cut.lastIndexOf(' ');
  return (sp > 20 ? cut.slice(0, sp) : cut) + '…';
}

function buildEmails(show, guest, fit, angles) {
  guest = normalizeGuest(guest);
  var showName = show.showName || 'your show';
  var angle = (angles && angles[0]) || { title: 'a guest episode', episodeTitle: '', topic: guest.topics[0] || '' };
  var matched = fit && fit.matchedTopics.length ? fit.matchedTopics : guest.topics;
  var ep = '';
  if (fit && matched.length && fit.topicEpisodes[matched[0]] && fit.topicEpisodes[matched[0]][0]) {
    ep = fit.topicEpisodes[matched[0]][0];
  }
  var past = guest.pastAppearances.length
    ? ' I have been a guest on ' + guest.pastAppearances.slice(0, 2).join(' and ') + ', so I know how to keep answers tight and quotable.'
    : '';
  var outreach = {
    subject: subjectLine('Guest idea for ' + showName + ': ' + angle.topic),
    body: [
      'Hi ' + showName + ' team,',
      '',
      'I am ' + guest.name + (guest.title ? ', ' + guest.title : '') + '. ' +
        (ep ? 'Your episode “' + ep + '” is exactly the conversation my work sits next to, which is why I am writing.' :
          'I follow ' + showName + ' and your recent episodes sit right next to the work I do.'),
      '',
      'One episode idea for your audience: “' + angle.episodeTitle + '”. ' +
        (guest.hook ? 'The short version of my story: ' + guest.hook : 'I would walk through ' + angle.topic + ' with real numbers and the mistakes included.'),
      '',
      'Topics I can cover well: ' + (matched.length ? matched.join(', ') : guest.topics.join(', ')) + '.' + past,
      '',
      'Happy to send a one-page brief with talking points, or record a short test clip if that helps. Either way, thanks for the show — it is genuinely useful.',
      '',
      'Best,',
      guest.name
    ].join('\n')
  };
  var followUp = {
    subject: subjectLine('Re: guest idea for ' + showName + ' — ' + angle.topic),
    body: [
      'Hi ' + showName + ' team,',
      '',
      'Floating this back up in case it landed in a busy week. I am ' + guest.name +
        (guest.title ? ', ' + guest.title : '') + ', and I would love to bring “' + angle.episodeTitle + '” to ' + showName + '.',
      '',
      (guest.hook ? 'My one-line version: ' + guest.hook + ' ' : '') +
        'I can record on your schedule, keep it practical, and promote the episode to my own audience' +
        (guest.audienceSize ? ' (' + guest.audienceSize.toLocaleString('en-US') + ' people)' : '') + ' when it airs.',
      '',
      'If the timing or topic is not right, no problem at all — a one-line “not for us” is genuinely helpful. Thanks again for considering it.',
      '',
      'Best,',
      guest.name
    ].join('\n')
  };
  return { outreach: outreach, followUp: followUp };
}

// --- One-page guest brief ---

var LOGISTICS_CHECKLIST = [
  'Confirm date, time zone, and expected episode length in writing',
  'Quiet room, headphones, microphone 10–15 cm from your mouth',
  'Join the recording link 10 minutes early; test audio before the host arrives',
  'Glass of water nearby; phone on silent; notifications off',
  'Send headshot, one-line bio, and one link you want in the show notes',
  'Prepare 2–3 short stories with real numbers — specifics beat general advice',
  'Ask how the host wants the episode promoted, then share it on release day',
  'Send a thank-you note within 24 hours, with one quotable line they can clip'
];

function buildGuestBrief(show, guest, fit) {
  guest = normalizeGuest(guest);
  var bio = guest.bio || [
    guest.name + (guest.title ? ' is ' + guest.title : '') + '.',
    guest.topics.length ? 'They speak and write about ' + guest.topics.join(', ') + '.' : '',
    guest.hook ? guest.hook : '',
    guest.pastAppearances.length ? 'Previous podcast appearances include ' + guest.pastAppearances.join(', ') + '.' : '',
    guest.audienceSize ? 'They bring an audience of about ' + guest.audienceSize.toLocaleString('en-US') + ' across their own channels.' : ''
  ].filter(Boolean).join(' ');
  var talkingPoints = guest.topics.map(function (t) {
    var eps = (fit && fit.topicEpisodes[t]) || [];
    return eps.length
      ? cap(t) + ' — builds directly on the show’s episode “' + eps[0] + '”'
      : cap(t) + ' — a fresh angle the show has not covered yet';
  });
  return {
    heading: guest.name + (guest.title ? ' — ' + guest.title : ''),
    forShow: show.showName || '',
    bio: bio,
    talkingPoints: talkingPoints,
    hook: guest.hook,
    pastAppearances: guest.pastAppearances,
    logistics: LOGISTICS_CHECKLIST.slice()
  };
}

// --- Interview questions (15: 3 opener, 4 deep-dive, 3 story, 3 practical, 2 closer) ---

function buildQuestions(show, guest, fit) {
  guest = normalizeGuest(guest);
  var topics = (fit && fit.matchedTopics.length ? fit.matchedTopics : guest.topics).slice();
  if (!topics.length) topics = ['your work'];
  var themes = (show.episodes || []).map(function (e) { return e.title; }).filter(Boolean);
  var showName = show.showName || 'the show';
  var T = function (i) { return topics[i % topics.length]; };
  var E = function (i) { return themes.length ? themes[i % themes.length] : ''; };
  var q = [];
  var add = function (category, text) { q.push({ category: category, text: text }); };

  add('Opener', 'For listeners meeting you for the first time: what is ' + T(0) + ' in one sentence, and why should they care this year?');
  add('Opener', 'Your one-line story is “' + (guest.hook || 'a journey worth hearing') + '” — take us back to the moment it started.');
  add('Opener', E(0) ? 'Our episode “' + E(0) + '” opened this topic for the audience. Where does your experience agree with it — and where does it push back?'
                     : 'What is the one thing about ' + T(0) + ' that beginners always misunderstand?');

  add('Deep-dive', 'Walk us through how ' + T(0) + ' actually works under the hood — what are the moving parts most people never see?');
  add('Deep-dive', 'Where does ' + T(1) + ' connect to ' + T(0) + '? Most people treat them as separate problems.');
  add('Deep-dive', 'What data or evidence changed your mind about ' + T(2) + '? What did you believe before?');
  add('Deep-dive', E(1) ? 'In “' + E(1) + '” the advice was to start small and iterate. Does that hold for ' + T(3) + ', or does it break somewhere?'
                        : 'What is the strongest argument against your approach to ' + T(3) + ' — and where does it have a point?');

  add('Story', 'Tell us about the moment ' + T(0) + ' nearly failed for you. What did you do in the following 48 hours?');
  add('Story', 'What is a small, unglamorous decision in ' + T(1) + ' that quietly changed everything later?');
  add('Story', 'Who taught you the most about ' + T(3) + ', and what did they say that you still repeat?');

  add('Practical', 'If a listener wants to start with ' + T(0) + ' this week, what are the first three steps — in order?');
  add('Practical', 'What does a realistic budget and timeline for ' + T(2) + ' look like? Give us the honest numbers.');
  add('Practical', 'What tools or resources do you actually use for ' + T(3) + ' — and which popular one do you skip?');

  add('Closer', 'What is the one question about ' + T(0) + ' you wish hosts asked you more often? Answer it for us now.');
  add('Closer', 'Where should ' + showName + ' listeners find you, and what is the single best next step if this conversation landed?');

  return q;
}

// --- Tracker ---

var TRACKER_STATUSES = ['To contact', 'Pitched', 'Follow-up due', 'Booked', 'Recorded', 'Published', 'Passed'];
var TRACKER_COLUMNS = ['Show', 'Contact date', 'Status', 'Follow-up date', 'Notes'];

function addDays(dateStr, days) {
  var d = new Date(String(dateStr) + 'T00:00:00Z');
  if (isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function makeTrackerRow(showName, contactDate, status, notes) {
  return {
    show: String(showName || ''),
    contactDate: String(contactDate || ''),
    status: TRACKER_STATUSES.indexOf(status) >= 0 ? status : 'To contact',
    followUpDate: contactDate ? addDays(contactDate, 7) : '',
    notes: String(notes || '')
  };
}

function csvCell(v) {
  var s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function trackerToCsv(rows) {
  var lines = [TRACKER_COLUMNS.join(',')];
  (rows || []).forEach(function (r) {
    lines.push([r.show, r.contactDate, r.status, r.followUpDate, r.notes].map(csvCell).join(','));
  });
  return lines.join('\n');
}

function sampleTracker(referenceDate) {
  var base = referenceDate || new Date().toISOString().slice(0, 10);
  return [
    makeTrackerRow('The Maker’s Ledger', base, 'Pitched', 'Sent “pricing digital products” angle; brief attached.'),
    makeTrackerRow('Solo Build Weekly', addDays(base, -9), 'Follow-up due', 'Host replied “send more detail” — follow-up drafted.'),
    makeTrackerRow('Indie Revenue Radio', '', 'To contact', 'Check recent episodes before pitching.')
  ];
}

// --- Sample data (fictional) ---

var SAMPLE_GUEST = {
  name: 'Alex Rivera',
  title: 'creator-tools author and solo founder',
  topics: ['pricing digital products', 'solo founder marketing', 'building in public', 'podcast sponsorships'],
  audienceSize: 12000,
  pastAppearances: ['Solo Build Weekly', 'The Template Tapes'],
  hook: 'I turned a $29 spreadsheet template into a six-figure solo business with no ads and no team.',
  bio: ''
};

var SAMPLE_SHOW = {
  showName: 'The Maker’s Ledger',
  description: 'Indie founders and solo makers building small, profitable businesses — real revenue numbers, no hustle theatre.',
  audienceSize: 8500,
  episodes: [
    { title: 'Pricing your first digital product without guessing', description: 'A solo maker walks through pricing experiments, from $9 to $49.', topics: ['pricing', 'digital products'], pubDate: '' },
    { title: 'Marketing as a solo founder with no ad budget', description: 'Channels that work when the marketing team is one person.', topics: ['solo founder', 'marketing'], pubDate: '' },
    { title: 'Building in public: what month 12 taught me', description: 'Twelve months of public revenue reports, and what changed.', topics: ['building in public'], pubDate: '' },
    { title: 'Newsletters that sell while you sleep', description: 'Email lists as the quiet sales engine for small products.', topics: ['email', 'newsletters'], pubDate: '' },
    { title: 'Productized services for tired freelancers', description: 'Turning one-off client work into a repeatable offer.', topics: ['freelancing', 'services'], pubDate: '' },
    { title: 'The $10k month breakdown: revenue, costs, lessons', description: 'A full ledger review of a first five-figure month.', topics: ['revenue', 'solo business'], pubDate: '' }
  ]
};

function sampleRss(referenceDate) {
  var base = referenceDate ? new Date(referenceDate) : new Date();
  function pub(daysAgo) {
    var d = new Date(base.getTime() - daysAgo * 86400000);
    return d.toUTCString();
  }
  var items = SAMPLE_SHOW.episodes.map(function (e, i) {
    return '    <item>\n      <title>' + e.title + '</title>\n' +
      '      <description>' + e.description + '</description>\n' +
      e.topics.map(function (t) { return '      <category>' + t + '</category>\n'; }).join('') +
      '      <pubDate>' + pub(5 + i * 7) + '</pubDate>\n    </item>';
  }).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">\n  <channel>\n' +
    '    <title>The Maker’s Ledger</title>\n' +
    '    <description>' + SAMPLE_SHOW.description + '</description>\n' +
    items + '\n  </channel>\n</rss>';
}

var api = {
  parseRss: parseRss,
  showFromManual: showFromManual,
  normalizeGuest: normalizeGuest,
  computeFit: computeFit,
  audienceBand: audienceBand,
  AUDIENCE_BANDS: AUDIENCE_BANDS,
  buildPitchAngles: buildPitchAngles,
  buildEmails: buildEmails,
  buildGuestBrief: buildGuestBrief,
  buildQuestions: buildQuestions,
  LOGISTICS_CHECKLIST: LOGISTICS_CHECKLIST,
  TRACKER_STATUSES: TRACKER_STATUSES,
  TRACKER_COLUMNS: TRACKER_COLUMNS,
  addDays: addDays,
  makeTrackerRow: makeTrackerRow,
  trackerToCsv: trackerToCsv,
  sampleTracker: sampleTracker,
  SAMPLE_GUEST: SAMPLE_GUEST,
  SAMPLE_SHOW: SAMPLE_SHOW,
  sampleRss: sampleRss
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
} else if (typeof window !== 'undefined') {
  window.GuestKit = api;
}
