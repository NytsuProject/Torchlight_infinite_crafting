/*
 * calculator.js — Espejo del motor Python (lab/damage_engine.py).
 * Fórmula canónica de TLI verificada contra el ejemplo ancla (Ice Lances Lv8 -> ~1263 DPS).
 *
 * Daño = Base × (1 + Σ Increased) × Π(1 + Moreᵢ) × (1 + Σ Gain) × CritMult
 * - attack: (base+added) × effectiveness ; spell: base + (added × effectiveness)
 * - increased es ADITIVO ; more es MULTIPLICATIVO entre buckets
 * - skill level 21-30: +10% more/nivel ; 31+: +8% more/nivel
 */
(function (global) {
  function moreFromLevel(level) {
    if (level <= 20) return 0;
    if (level <= 30) return 0.10 * (level - 20);
    return 0.10 * 10 + 0.08 * (level - 30);
  }

  // state contendrá los modificadores introducidos en la UI
  function compute(state) {
    const base = num(state.base);
    const added = num(state.added);
    const eff = num(state.effectiveness, 1);
    const inc = 1 + num(state.increased_pct) / 100;
    let more = 1;
    state.more_pct.forEach(m => { more *= (1 + num(m) / 100); });
    // bonus por nivel
    more *= (1 + moreFromLevel(num(state.level, 20)));
    const gain = 1 + num(state.gain_pct) / 100;

    const baseTotal = state.skill_type === "attack"
      ? (base + added) * eff
      : base + (added * eff);

    const preCrit = baseTotal * inc * more * gain;
    const critChance = num(state.crit_chance, 0);
    const critMult = num(state.crit_mult_pct, 200) / 100;
    const expected = preCrit * (1 + critChance * (critMult - 1));
    const cps = num(state.casts_per_sec, 1);
    const dps = expected * cps;

    return {
      baseTotal: round(baseTotal),
      incFactor: round(inc, 3),
      moreFactor: round(more, 3),
      gainFactor: round(gain, 3),
      perCast: round(preCrit),
      expectedPerCast: round(expected),
      dps: round(dps),
      breakdown: [
        `Base total (${state.skill_type}): ${round(baseTotal)}`,
        `× (1 + Increased ${num(state.increased_pct)}%) = ${round(inc, 3)}`,
        `× Π(1 + More) [${state.more_pct.map(m=>num(m)+'%').join(' · ')}] × nivel(${num(state.level,20)}) = ${round(more, 3)}`,
        `× (1 + Gain ${num(state.gain_pct)}%) = ${round(gain, 3)}`,
        `× Crit esperado (${Math.round(critChance*100)}% × ${critMult}x) ` +
          `= ${round(expected)} por cast`,
        `× ${cps} casts/s = ${round(dps)} DPS`
      ]
    };
  }

  function num(v, d = 0) { const n = parseFloat(v); return isFinite(n) ? n : d; }
  function round(n, p = 2) { const f = Math.pow(10, p); return Math.round(n * f) / f; }

  global.TLI_calc = { compute, moreFromLevel, round, num };
})(window);
