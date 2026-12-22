/* Local daily challenge reporting. No global scores or security authority. */
(() => {
  'use strict';
  const ACTIVE_KEY = 'gnk_challenge_active_v2';
  const LIVE_KEY = 'gnk_challenge_live_v2';
  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const targets = Object.freeze({gra7: 750, gra8: 3, gra9: 500, gra11: 120, gra13: 30, gra14: 25, gra17: 5});
  const dayKey = () => {
    const p = Object.fromEntries(dateFormatter.formatToParts(new Date()).map(({type, value}) => [type, value]));
    return [p.year, p.month, p.day].join('-');
  };
  function report(gameId, value) {
    if (!Object.hasOwn(targets, gameId) || !Number.isFinite(value) || value < 0) return false;
    try {
      const active = JSON.parse(localStorage.getItem(ACTIVE_KEY) || 'null');
      if (!active || active.gameId !== gameId || active.dateKey !== dayKey() ||
          typeof active.challengeId !== 'string') return false;
      const previous = JSON.parse(localStorage.getItem(LIVE_KEY) || 'null');
      const same = previous && previous.gameId === gameId &&
        previous.dateKey === active.dateKey && previous.challengeId === active.challengeId;
      const next = Math.min(value, targets[gameId]);
      if (same && Number.isFinite(previous.value) && previous.value >= next) return false;
      localStorage.setItem(LIVE_KEY, JSON.stringify({
        dateKey: active.dateKey, gameId, challengeId: active.challengeId, value: next
      }));
      return true;
    } catch (error) {
      // Games remain playable if browser storage is disabled/full.
      return false;
    }
  }
  window.GNKChallenge = Object.freeze({ report });
})();
