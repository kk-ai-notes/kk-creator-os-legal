(function () {
  // Interactive tabs (Overview / Workflow preview)
  document.querySelectorAll('[data-tab-group]').forEach(function (group) {
    var buttons = group.querySelectorAll('[data-tab-target]');
    var panels = group.querySelectorAll('[data-tab-panel]');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-tab-target');
        buttons.forEach(function (b) { b.classList.toggle('active', b === btn); });
        panels.forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-tab-panel') === target); });
      });
    });
  });

  // Live TikTok & Multi-Platform Pre-Flight Validator
  var captionEl = document.getElementById('pf-caption');
  var tagsEl = document.getElementById('pf-tags');
  var durationEl = document.getElementById('pf-duration');
  var privacyEl = document.getElementById('pf-privacy');
  var modeEl = document.getElementById('pf-mode');
  var resultsEl = document.getElementById('pf-results');
  var previewEl = document.getElementById('pf-preview');

  function runPreflight() {
    if (!captionEl || !resultsEl) return;
    var caption = (captionEl.value || '').trim();
    var rawTags = (tagsEl ? tagsEl.value : '').split(/[,，\s]+/).map(function (t) { return t.replace(/^#/, '').trim(); }).filter(Boolean);
    var duration = Number(durationEl ? durationEl.value : 0) || 0;
    var privacy = privacyEl ? privacyEl.value : 'PUBLIC_TO_EVERYONE';
    var mode = modeEl ? modeEl.value : 'direct_post';

    var tagSuffix = rawTags.length ? ' ' + rawTags.map(function (t) { return '#' + t; }).join(' ') : '';
    var combined = (caption + (caption.indexOf('#') === -1 ? tagSuffix : '')).trim();

    var checks = [];
    // 1. Caption length (TikTok 2200 char max)
    if (!combined) {
      checks.push({ label: 'Caption & Hashtags', status: 'warn', badge: 'EMPTY', detail: 'Enter a caption or hashtags to preview TikTok post_info.title.' });
    } else if (combined.length <= 2200) {
      checks.push({ label: 'Caption Length (' + combined.length + ' / 2,200)', status: 'ok', badge: 'PASS', detail: 'Within TikTok Content Posting API v2 & Instagram Reels 2,200-char limit.' });
    } else {
      checks.push({ label: 'Caption Length (' + combined.length + ' / 2,200)', status: 'err', badge: 'OVER LIMIT', detail: 'Exceeds 2,200 characters; KK Creator OS trims before API dispatch.' });
    }

    // 2. Duration check against TikTok 600s & IG Reels 900s
    if (duration <= 0) {
      checks.push({ label: 'Video Duration Guard', status: 'warn', badge: 'ENTER SEC', detail: 'Provide video length in seconds to test creator_info duration limits.' });
    } else if (duration <= 600) {
      checks.push({ label: 'TikTok Duration (' + duration + 's / 600s max)', status: 'ok', badge: 'PASS', detail: 'Passes TikTok max_video_post_duration_sec and Instagram Reels 900s cap.' });
    } else if (duration <= 900) {
      checks.push({ label: 'Duration (' + duration + 's)', status: 'err', badge: 'TIKTOK BLOCK', detail: 'Exceeds TikTok 10-min (600s) API cap; blocked pre-upload with 0 bytes sent. Still eligible for Instagram Reels (<= 900s).' });
    } else {
      checks.push({ label: 'Duration (' + duration + 's)', status: 'err', badge: 'BLOCKED', detail: 'Exceeds both TikTok (600s) and Instagram Reels (900s) official API limits.' });
    }

    // 3. Hashtag recommendation
    if (rawTags.length >= 3 && rawTags.length <= 5) {
      checks.push({ label: 'TikTok Hashtags (' + rawTags.length + ' tags)', status: 'ok', badge: 'OPTIMAL', detail: 'Matches recommended 3-5 topic hashtags for TikTok discovery.' });
    } else {
      checks.push({ label: 'TikTok Hashtags (' + rawTags.length + ' tags)', status: 'warn', badge: 'RECOMMEND 3-5', detail: 'Using 3 to 5 focused hashtags improves readability and discovery.' });
    }

    // 4. Delivery mode & privacy alignment
    var endpoint = mode === 'direct_post' ? '/v2/post/publish/video/init/' : '/v2/post/publish/inbox/video/init/';
    checks.push({
      label: 'API Route & Privacy (' + privacy + ')',
      status: 'ok',
      badge: mode === 'direct_post' ? 'DIRECT POST' : 'INBOX DRAFT',
      detail: 'Calls POST ' + endpoint + ' via FILE_UPLOAD after querying /v2/post/publish/creator_info/query/.'
    });

    resultsEl.innerHTML = checks.map(function (c) {
      var pillCls = c.status === 'ok' ? 'pill-ok' : c.status === 'warn' ? 'pill-warn' : 'pill-err';
      return '<div class="check-row"><div><strong>' + c.label + '</strong><div style="color:#6b7280;font-size:12.5px;margin-top:2px;">' + c.detail + '</div></div><span class="pill ' + pillCls + '">' + c.badge + '</span></div>';
    }).join('');

    if (previewEl) {
      previewEl.textContent = JSON.stringify({
        endpoint: 'https://open.tiktokapis.com' + endpoint,
        post_info: mode === 'direct_post' ? {
          title: combined.slice(0, 2200),
          privacy_level: privacy,
          disable_comment: false,
          disable_duet: false,
          disable_stitch: false
        } : undefined,
        source_info: { source: 'FILE_UPLOAD', chunk_size: 10485760 }
      }, null, 2);
    }
  }

  [captionEl, tagsEl, durationEl, privacyEl, modeEl].forEach(function (el) {
    if (el) el.addEventListener('input', runPreflight);
    if (el) el.addEventListener('change', runPreflight);
  });
  runPreflight();

  // Interactive Chapter Timestamp Validator (on tools.html)
  var chInput = document.getElementById('ch-input');
  var chOut = document.getElementById('ch-output');
  function runChapters() {
    if (!chInput || !chOut) return;
    var lines = (chInput.value || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) {
      chOut.innerHTML = '<div class="check-row"><span>Enter timestamped chapters (e.g. <code>00:00 Intro</code>) to validate formatting.</span></div>';
      return;
    }
    var html = lines.map(function (line, idx) {
      var m = line.match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s+(.+)$/);
      if (!m) {
        return '<div class="check-row"><div><strong>Line ' + (idx + 1) + '</strong>: ' + line + '</div><span class="pill pill-err">INVALID FORMAT</span></div>';
      }
      var ts = m[1], title = m[2];
      var lenOk = title.length <= 28;
      var startOk = idx > 0 || ts === '00:00' || ts === '0:00';
      var status = startOk && lenOk ? 'pill-ok' : 'pill-warn';
      var badge = !startOk ? 'START AT 00:00' : (lenOk ? title.length + ' CHARS · OK' : title.length + ' CHARS · LONG');
      return '<div class="check-row"><div><code>' + ts + '</code> <strong>' + title + '</strong></div><span class="pill ' + status + '">' + badge + '</span></div>';
    }).join('');
    chOut.innerHTML = html;
  }
  if (chInput) {
    chInput.addEventListener('input', runChapters);
    runChapters();
  }
})();
