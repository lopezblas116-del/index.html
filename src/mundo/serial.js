// Serialización columnar de almas (agV2).
// El 70% del peso del guardado eran CLAVES JSON repetidas 325 veces: cada alma
// repetía ~40 nombres de campo. El esquema fijo pasa los valores a filas y las
// claves viven UNA sola vez. Los campos que aparezcan en el futuro (fuera del
// esquema) se preservan en `x` (extras) — nada se pierde en una migración.
(function (G) {
  // esquema de nivel superior (orden estable: agregar al final, nunca reordenar)
  const SCHEMA = [
    'id', 'name', 'epi', 'fac', 'rank', 'level', 'xp', 'stats', 'hp', 'rasgos',
    'ocultos', 'secreto', 'sueno', 'oficio', 'birthIsl', 'isl', 'state', 'act',
    'crew', 'ship', 'berries', 'bounty', 'inf', 'lowUntil', 'pos', 'plan',
    'nextThink', 'fruta', 'maestria', 'opinion', 'insignias', 'user', 'habil',
    'arrestos', 'cobros', 'raza', 'anim', 'necesita', 'frutasCount',
    '_apariencia', '_bandera', 'nacidoT', '_oneLatamId', 'cofre', 'momentos',
    'crimeT', 'secretosHallados', 'batallas', 'haki'
  ];
  const CONJUNTO = new Set(SCHEMA);
  // sub-esquemas de objetos de claves fijas: se guardan como arrays de valores
  const SUB = {
    stats: ['fue', 'agi', 'agu', 'ing'],
    ocultos: ['valor', 'ambicion', 'lealtad', 'intel', 'codicia', 'curios', 'social', 'obed'],
    necesita: ['comer', 'dormir'],
    pos: ['x', 'y'],
    _apariencia: ['skin', 'hair', 'accessory', 'eyes', 'outfit', 'outfitColor', 'detail', 'coat', 'race'],
    haki: ['obs', 'arm', 'rey']
  };
  // objetos de claves variables (rasgos ganan justicia en marines; opinion crece
  // con cada relación; insignias se gana a lo largo de la vida): pares planos k,v
  const PARES = new Set(['rasgos', 'opinion', 'insignias']);

  const enPares = (o) => { const r = []; for (const k of Object.keys(o || {})) { r.push(k, o[k]); } return r; };
  const dePares = (a) => { const o = {}; if (Array.isArray(a)) for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };

  // ── PODAS DE COLA: los rastros largos mueren en el GUARDADO, no en memoria ──
  const podarOpinion = (o) => {
    if (!o) return o;
    const claves = Object.keys(o);
    if (claves.length <= 12) return o;
    const fuertes = claves.sort((a, b) => Math.abs(o[b]) - Math.abs(o[a])).slice(0, 12);
    return Object.fromEntries(fuertes.map(k => [k, o[k]]));
  };

  // campos que el mundo inicializa explícitamente en null (no confundir con ausentes)
  const NULABLES = new Set(['epi', 'plan', 'fruta', '_bandera']);

  function encodeAlma(a) {
    const row = SCHEMA.map(k => {
      const v = a[k];
      if (v === undefined) return ''; // centinela de ausencia (ningún campo real vale '')
      if (SUB[k]) return SUB[k].map(s => v[s] === undefined ? null : v[s]);
      if (PARES.has(k)) return enPares(k === 'opinion' ? podarOpinion(v) : v);
      if (k === 'momentos') return (Array.isArray(v) ? v.slice(-10) : v);
      if (k === 'cofre') return (Array.isArray(v) ? v.slice(-8) : v);
      return v;
    });
    const extras = {};
    for (const k of Object.keys(a)) if (!CONJUNTO.has(k)) extras[k] = a[k];
    return Object.keys(extras).length ? { r: row, x: extras } : row;
  }

  G.SERIAL = {
    encodeAlmas(list) {
      if (!Array.isArray(list)) return list;
      return { agv: 2, rows: list.map(encodeAlma) };
    },
    decodeAlmas(agg) {
      // mundos viejos: array de objetos tal cual (migración transparente)
      if (!agg || agg.agv !== 2 || !Array.isArray(agg.rows)) return Array.isArray(agg) ? agg : [];
      return agg.rows.map(r => {
        const row = Array.isArray(r) ? r : r.r;
        const a = {};
        SCHEMA.forEach((k, i) => {
          const v = row[i];
          if (v === '') return; // centinela: el campo no existía, sigue ausente
          if (v === null && !NULABLES.has(k)) return;
          if (SUB[k]) { const o = {}; SUB[k].forEach((s, j) => { o[s] = v[j]; }); a[k] = o; }
          else if (PARES.has(k)) a[k] = dePares(v);
          else a[k] = v;
        });
        if (!Array.isArray(r) && r.x) Object.assign(a, r.x);
        return a;
      });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
