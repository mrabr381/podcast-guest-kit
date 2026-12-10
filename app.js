'use strict';
(function () {
  var G = window.GuestKit;
  var $ = function (id) { return document.getElementById(id); };

  var mode = 'rss'; // 'rss' | 'manual'
  var emailTab = 'outreach';
  var tracker = G.sampleTracker();
  var currentEmails = null;
  var currentQuestions = [];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function readShow() {
    if (mode === 'rss') {
      var show = G.parseRss($('rssText').value);
      show.audienceSize = G.normalizeGuest({ audienceSize: $('showAudienceSize').value }).audienceSize;
      return show;
    }
    return G.showFromManual({
      showName: $('mShowName').value,
      episodeTitles: $('mEpisodes').value,
      audienceDescription: $('mAudience').value,
      audienceSize: $('showAudienceSize').value,
      lastEpisodeDate: $('mLastDate').value
    });
  }

  function readGuest() {
    return G.normalizeGuest({
      name: $('gName').value,
      title: $('gTitle').value,
      topics: $('gTopics').value,
      audienceSize: $('gAudience').value,
      pastAppearances: $('gPast').value,
      hook: $('gHook').value,
      bio: $('gBio').value
    });
  }

  function render() {
    var show = readShow();
    var guest = readGuest();
    var fit = G.computeFit(show, guest);
    var angles = G.buildPitchAngles(show, guest, fit);
    currentEmails = G.buildEmails(show, guest, fit, angles);
    var brief = G.buildGuestBrief(show, guest, fit);
    currentQuestions = G.buildQuestions(show, guest, fit);

    $('showSummary').textContent = show.showName
      ? 'Read: “' + show.showName + '” — ' + show.episodes.length + ' episode(s) found.'
      : 'No show read yet — paste an RSS feed or fill the manual fields.';

    $('fitScore').textContent = fit.total;
    $('fitVerdict').textContent = fit.verdict;
    $('fitSub').textContent = (guest.name || 'Guest') + ' × ' + (show.showName || 'show') + ' — out of 100';
    $('fitFactors').innerHTML = fit.breakdown.map(function (b) {
      var pct = Math.round((b.score / b.max) * 100);
      return '<div class="factor"><div class="f-top"><span>' + esc(b.factor) + '</span><span>' +
        b.score + ' / ' + b.max + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="f-note">' + esc(b.note) + '</div></div>';
    }).join('');

    $('angles').innerHTML = angles.map(function (a, i) {
      return '<div class="angle"><h3>Angle ' + (i + 1) + ' — ' + esc(a.title) + '</h3>' +
        '<p><b>Why this audience cares:</b> ' + esc(a.why) + '</p>' +
        '<div class="ep"><b>Suggested episode title:</b> ' + esc(a.episodeTitle) + '</div></div>';
    }).join('');

    renderEmail();

    $('brief').innerHTML =
      '<h2>' + esc(brief.heading || 'Guest brief') + '</h2>' +
      '<p class="for">Guest brief for ' + esc(brief.forShow || 'the show') + '</p>' +
      '<p>' + esc(brief.bio) + '</p>' +
      (brief.hook ? '<p><b>One-line hook:</b> ' + esc(brief.hook) + '</p>' : '') +
      '<h3>Talking points</h3><ul>' +
      brief.talkingPoints.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      '<h3>Recording-day logistics</h3><ul class="check">' +
      brief.logistics.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';

    $('questions').innerHTML = currentQuestions.map(function (q) {
      return '<li><span class="qcat">' + esc(q.category) + '</span>' + esc(q.text) + '</li>';
    }).join('');

    renderTracker();
  }

  function renderEmail() {
    if (!currentEmails) return;
    var e = emailTab === 'outreach' ? currentEmails.outreach : currentEmails.followUp;
    $('emailBox').innerHTML = '<div class="subj">Subject: ' + esc(e.subject) + '</div>' + esc(e.body);
    $('tabOutreach').classList.toggle('active', emailTab === 'outreach');
    $('tabFollowUp').classList.toggle('active', emailTab === 'followUp');
  }

  function renderTracker() {
    $('trackerBody').innerHTML = tracker.map(function (r, i) {
      var opts = G.TRACKER_STATUSES.map(function (s) {
        return '<option' + (s === r.status ? ' selected' : '') + '>' + esc(s) + '</option>';
      }).join('');
      return '<tr>' +
        '<td class="wide"><input data-i="' + i + '" data-k="show" value="' + esc(r.show) + '"></td>' +
        '<td><input type="date" data-i="' + i + '" data-k="contactDate" value="' + esc(r.contactDate) + '"></td>' +
        '<td><select data-i="' + i + '" data-k="status">' + opts + '</select></td>' +
        '<td><input type="date" data-i="' + i + '" data-k="followUpDate" value="' + esc(r.followUpDate) + '"></td>' +
        '<td class="wide"><input data-i="' + i + '" data-k="notes" value="' + esc(r.notes) + '"></td>' +
        '<td class="act"><button class="btn-danger" type="button" data-del="' + i + '">✕</button></td></tr>';
    }).join('');
  }

  function loadSample() {
    mode = 'rss';
    $('tabRss').classList.add('active');
    $('tabManual').classList.remove('active');
    $('rssMode').hidden = false;
    $('manualMode').hidden = true;
    $('rssText').value = G.sampleRss();
    $('showAudienceSize').value = G.SAMPLE_SHOW.audienceSize;
    $('mShowName').value = G.SAMPLE_SHOW.showName;
    $('mEpisodes').value = G.SAMPLE_SHOW.episodes.map(function (e) { return e.title; }).join('\n');
    $('mAudience').value = G.SAMPLE_SHOW.description;
    $('mLastDate').value = G.addDays(new Date().toISOString().slice(0, 10), -5);
    $('gName').value = G.SAMPLE_GUEST.name;
    $('gTitle').value = G.SAMPLE_GUEST.title;
    $('gTopics').value = G.SAMPLE_GUEST.topics.join('\n');
    $('gHook').value = G.SAMPLE_GUEST.hook;
    $('gAudience').value = G.SAMPLE_GUEST.audienceSize;
    $('gPast').value = G.SAMPLE_GUEST.pastAppearances.join('\n');
    $('gBio').value = '';
    tracker = G.sampleTracker();
    render();
  }

  function copyText(text, btn) {
    function done() {
      var old = btn.textContent;
      btn.textContent = 'Copied ✓';
      setTimeout(function () { btn.textContent = old; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, done);
    } else {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
      document.body.removeChild(ta);
      done();
    }
  }

  // Wire inputs
  ['rssText', 'showAudienceSize', 'mShowName', 'mEpisodes', 'mAudience', 'mLastDate',
   'gName', 'gTitle', 'gTopics', 'gHook', 'gAudience', 'gPast', 'gBio'].forEach(function (id) {
    $(id).addEventListener('input', render);
  });

  $('tabRss').addEventListener('click', function () {
    mode = 'rss';
    $('tabRss').classList.add('active'); $('tabManual').classList.remove('active');
    $('rssMode').hidden = false; $('manualMode').hidden = true;
    render();
  });
  $('tabManual').addEventListener('click', function () {
    mode = 'manual';
    $('tabManual').classList.add('active'); $('tabRss').classList.remove('active');
    $('rssMode').hidden = true; $('manualMode').hidden = false;
    render();
  });

  $('tabOutreach').addEventListener('click', function () { emailTab = 'outreach'; renderEmail(); });
  $('tabFollowUp').addEventListener('click', function () { emailTab = 'followUp'; renderEmail(); });

  $('btnCopyEmail').addEventListener('click', function () {
    var e = emailTab === 'outreach' ? currentEmails.outreach : currentEmails.followUp;
    copyText('Subject: ' + e.subject + '\n\n' + e.body, this);
  });
  $('btnCopyQuestions').addEventListener('click', function () {
    copyText(currentQuestions.map(function (q, i) {
      return (i + 1) + '. [' + q.category + '] ' + q.text;
    }).join('\n'), this);
  });
  $('btnPrintBrief').addEventListener('click', function () { window.print(); });
  $('btnSample').addEventListener('click', loadSample);
  $('btnClear').addEventListener('click', function () {
    ['gName', 'gTitle', 'gTopics', 'gHook', 'gAudience', 'gPast', 'gBio'].forEach(function (id) { $(id).value = ''; });
    render();
  });

  $('trackerBody').addEventListener('input', function (ev) {
    var el = ev.target;
    var i = el.getAttribute('data-i');
    var k = el.getAttribute('data-k');
    if (i === null || !k) return;
    tracker[+i][k] = el.value;
    if (k === 'contactDate') {
      tracker[+i].followUpDate = el.value ? G.addDays(el.value, 7) : '';
      var fu = document.querySelector('input[data-i="' + i + '"][data-k="followUpDate"]');
      if (fu) fu.value = tracker[+i].followUpDate;
    }
  });
  $('trackerBody').addEventListener('click', function (ev) {
    var del = ev.target.getAttribute('data-del');
    if (del !== null && del !== undefined) {
      tracker.splice(+del, 1);
      renderTracker();
    }
  });
  $('btnAddRow').addEventListener('click', function () {
    tracker.push(G.makeTrackerRow('', '', 'To contact', ''));
    renderTracker();
  });
  $('btnCsv').addEventListener('click', function () {
    var blob = new Blob([G.trackerToCsv(tracker)], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'podcast-outreach-tracker.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 500);
  });

  loadSample();
})();
