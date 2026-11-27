import { ABILITIES, CLASSES, RACES } from './catalog.js';

/*
Правила D&D 5e для персонажа 1 уровня: модификаторы, КД, хиты и проверка значений.
Это заглушка вместо бэкенда. В рабочей версии персонажа создаёт VAE и проверяет
Rule Engine на сервере (POST /api/generate), а фронт только показывает результат.
Функции чистые, их можно проверить в Node без браузера.
*/
export const MIN_SCORE = 3;
export const MAX_SCORE = 20;

export function mod(score) {
  return Math.floor((score - 10) / 2);
}

// «+3», «+0», «−1» (настоящий минус, а не дефис)
export function signed(n) {
  return n < 0 ? "−" + Math.abs(n) : "+" + n;
}

// «+ 3 за Телосложение» / «− 1 за Ловкость» для строк с объяснением
function term(n, what) {
  return (n < 0 ? "− " : "+ ") + Math.abs(n) + " за " + what;
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

function rollAbility(rng) {
  var dice = [0, 0, 0, 0].map(function () { return 1 + Math.floor(rng() * 6); });
  dice.sort(function (a, b) { return a - b; });
  return dice[1] + dice[2] + dice[3]; // 4d6, самый низкий кубик отбрасывается
}

export function findRace(id) {
  return RACES.filter(function (r) { return r.id === id; })[0];
}

export function findClass(id) {
  return CLASSES.filter(function (c) { return c.id === id; })[0];
}

function racialBonus(race, cls) {
  var bonus = {};
  Object.keys(race.bonus).forEach(function (k) { bonus[k] = race.bonus[k]; });
  if (race.flex) {
    // Полуэльф: +1 к двум характеристикам, кроме Харизмы. Берём самые важные для класса.
    cls.priority
      .filter(function (k) { return k !== "cha" && !bonus[k]; })
      .slice(0, race.flex)
      .forEach(function (k) { bonus[k] = 1; });
  }
  return bonus;
}

export function derive(c) {
  var s = c.scores;
  var cls = findClass(c.classId);
  var a = cls.armor;
  var dexM = mod(s.dex);
  var ac, parts;

  if (a.type === "unarmored") {
    var extraName = ABILITIES.filter(function (x) { return x.key === a.extra; })[0].name;
    var extraM = mod(s[a.extra]);
    ac = 10 + dexM + extraM;
    parts = ["10"];
    if (dexM) parts.push(term(dexM, "Ловкость"));
    if (extraM) parts.push(term(extraM, extraName));
  } else {
    var dexPart = a.dexCap === 0 ? 0 : a.dexCap == null ? dexM : Math.min(dexM, a.dexCap);
    ac = a.base + dexPart + (a.shield || 0);
    parts = [String(a.base)];
    if (dexPart) parts.push(term(dexPart, "Ловкость"));
    if (a.shield) parts.push(term(a.shield, "щит"));
  }

  var conM = mod(s.con);
  var hp = Math.max(1, cls.hitDie + conM);
  var hpNote = cls.hitDie + " за " + cls.acc + (conM ? " " + term(conM, "Телосложение") : "");

  return {
    ac: ac,
    acNote: parts.length > 1 ? a.label + ": " + parts.join(" ") : a.label,
    hp: hp,
    hpNote: hpNote
  };
}

export function validate(scores) {
  var errors = [];
  ABILITIES.forEach(function (ab) {
    var v = scores[ab.key];
    if (typeof v !== "number" || !isFinite(v) || Math.floor(v) !== v) {
      errors.push({ key: ab.key, message: "Введите целое число в поле «" + ab.name + "»." });
    } else if (v > MAX_SCORE) {
      errors.push({ key: ab.key, message: ab.name + " не может быть больше " + MAX_SCORE + ". Уменьшите значение и проверьте ещё раз." });
    } else if (v < MIN_SCORE) {
      errors.push({ key: ab.key, message: ab.name + " не может быть меньше " + MIN_SCORE + ". Увеличьте значение и проверьте ещё раз." });
    }
  });
  return { valid: errors.length === 0, errors: errors };
}

export function generate(params, rng) {
  rng = rng || Math.random;
  var race = params.race && params.race !== "random" ? findRace(params.race) : pick(RACES, rng);
  var cls = params.cls && params.cls !== "random" ? findClass(params.cls) : pick(CLASSES, rng);

  var rolls = [0, 0, 0, 0, 0, 0].map(function () { return rollAbility(rng); });
  rolls.sort(function (a, b) { return b - a; });

  // Две главные характеристики класса получают лучшие броски, остальные немного перемешиваются
  var order = cls.priority.slice();
  for (var i = 2; i < order.length - 1; i++) {
    if (rng() < 0.35) { var t = order[i]; order[i] = order[i + 1]; order[i + 1] = t; }
  }

  var base = {};
  order.forEach(function (k, idx) { base[k] = rolls[idx]; });
  var bonus = racialBonus(race, cls);
  var scores = {};
  ABILITIES.forEach(function (ab) { scores[ab.key] = base[ab.key] + (bonus[ab.key] || 0); });

  var c = {
    id: null,
    name: pick(race.names, rng),
    raceId: race.id,
    classId: cls.id,
    level: 1,
    base: base,
    bonus: bonus,
    scores: scores
  };
  var d = derive(c);
  Object.keys(d).forEach(function (k) { c[k] = d[k]; });
  c.check = validate(scores);
  return c;
}

export function toExport(c) {
  var row = {
    id: c.id || "",
    name: c.name,
    race: findRace(c.raceId).name,
    class: findClass(c.classId).name,
    level: c.level
  };
  ABILITIES.forEach(function (ab) { row[ab.key] = c.scores[ab.key]; });
  row.ac = c.ac;
  row.hp = c.hp;
  return row;
}

export function toCSV(list) {
  var rows = list.map(toExport);
  var head = Object.keys(rows[0]);
  var esc = function (v) {
    v = String(v);
    return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  return [head.join(",")].concat(rows.map(function (r) {
    return head.map(function (h) { return esc(r[h]); }).join(",");
  })).join("\r\n");
}
