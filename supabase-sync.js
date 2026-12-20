/* ============================================================================
   TimerX / ChronoPulse - Supabase Security & Authoritative Sync Layer (v1.0.0)
   ----------------------------------------------------------------------------
   Lightweight Port 443 HTTPS client using ONLY the public publishable key.
   All writes go through strict SECURITY DEFINER Postgres RPCs with:
   - Unique, case-insensitive, device-bound usernames
   - Server-side 24-hour rename cooldown & reserved-name blocking
   - Server-side 10-second victory anti-spam & 150/day cap
   - Deny-by-default RLS on raw tables (device_id is never exposed publicly)
   ========================================================================== */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://crmulrefkhjlwdbcgntt.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_DYcvtbDAHJx1unwQi6wR9A_fACUo0m2';

  function rpc(fnName, body) {
    return fetch(SUPABASE_URL + '/rest/v1/rpc/' + fnName, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body || {})
    }).then(function (res) {
      if (!res.ok) throw new Error('supabase_http_' + res.status);
      return res.json();
    });
  }

  function getDeviceId() {
    try {
      var existing = localStorage.getItem('chrono_device_id_v1');
      if (existing && /^dev_[a-zA-Z0-9_-]{8,60}$/.test(existing)) return existing;
    } catch (e) {}
    return '';
  }

  function registerPlayer(deviceId, username) {
    return rpc('register_or_update_player', {
      p_device_id: deviceId || getDeviceId(),
      p_username: String(username || '').trim()
    });
  }

  function submitVictory(record, deviceId) {
    if (!record || !record.id) return Promise.resolve({ ok: false, error: 'invalid_record' });
    return rpc('submit_timi_victory', {
      p_id: String(record.id),
      p_device_id: deviceId || getDeviceId(),
      p_username: String(record.username || ''),
      p_mode: String(record.mode || 'timi'),
      p_mode_title: String(record.modeTitle || 'TİMİ MOD'),
      p_target_text: String(record.targetText || '-'),
      p_user_time: String(record.userTime || '-'),
      p_bot_time: String(record.botTime || '-'),
      p_user_diff: String(record.userDiff || '-'),
      p_bot_diff: String(record.botDiff || '-')
    });
  }

  function fetchLeaderboard(limit) {
    return rpc('get_leaderboard', { p_limit: limit || 200 }).then(function (rows) {
      if (Array.isArray(rows) && rows.length > 0 && typeof window.mergeLeaderboardRecords === 'function') {
        window.mergeLeaderboardRecords(rows);
      }
      return Array.isArray(rows) ? rows : [];
    }).catch(function () {
      return [];
    });
  }

  function syncExistingIdentity() {
    try {
      var dev = getDeviceId();
      var uname = localStorage.getItem('chrono_username') || '';
      if (dev && uname) {
        registerPlayer(dev, uname).catch(function () {});
      }
    } catch (e) {}
  }

  window.TimerXSupabase = {
    url: SUPABASE_URL,
    registerPlayer: registerPlayer,
    submitVictory: submitVictory,
    fetchLeaderboard: fetchLeaderboard,
    enabled: true
  };

  function boot() {
    syncExistingIdentity();
    fetchLeaderboard(200);
    setTimeout(function () { fetchLeaderboard(200); }, 2500);
    setInterval(function () {
      if (document.visibilityState === 'visible') {
        fetchLeaderboard(200);
      }
    }, 25000);
    var openBtn = document.getElementById('openLeaderboardBtn');
    if (openBtn) {
      openBtn.addEventListener('click', function () {
        fetchLeaderboard(200);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
