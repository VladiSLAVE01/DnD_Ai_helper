import { ABILITIES } from './catalog';
import { findClass, findRace, mod, signed, validate } from './rules';
import { api } from './api';

/*
  Слой данных персонажей.
  Сервер (эндпоинты /heroes, /generate, /generate/batch) хранит только расу, класс,
  характеристики, КД и хиты. Ник, изменения характеристик и персонажи, сохранённые
  из сравнения, живут в localStorage этого браузера.
*/

export const FALLBACK_RACES = [
  'Человек', 'Полуэльф', 'Дварф (Холмовой)', 'Тифлинг', 'Полурослик легконогий',
  'Эльф Высший', 'Скальный гном', 'Лесной эльф', 'Полурослик-легконогий', 'Дварф',
  'Холмовой дварф', 'Драконорождённый', 'Полуорк', 'Горный дварф', 'Высший эльф',
  'Лесной гном', 'Драконорожденный',
];

export const FALLBACK_CLASSES = [
  'Варвар', 'Друид', 'Бард', 'Волшебник', 'Следопыт', 'Плут',
  'Жрец', 'Монах', 'Колдун', 'Паладин', 'Чародей', 'Боец',
];

const RU_KEY = { Сил: 'str', Лов: 'dex', Тел: 'con', Инт: 'int', Муд: 'wis', Хар: 'cha' };
const KEY_RU = { str: 'Сил', dex: 'Лов', con: 'Тел', int: 'Инт', wis: 'Муд', cha: 'Хар' };

const LS_LOCAL = 'cg.localHeroes';
const LS_EDITS = 'cg.heroEdits';
const LS_NAMES = 'cg.heroNames';

/* ---------- Соответствие названий сервера и локального справочника ---------- */

export function catalogClassId(className) {
  const n = String(className || '').trim().toLowerCase();
  if (n.startsWith('варвар')) return 'barbarian';
  if (n.startsWith('бард')) return 'bard';
  if (n.startsWith('жрец')) return 'cleric';
  if (n.startsWith('друид')) return 'druid';
  if (n.startsWith('воин') || n.startsWith('боец')) return 'fighter';
  if (n.startsWith('монах')) return 'monk';
  if (n.startsWith('паладин')) return 'paladin';
  if (n.startsWith('следопыт')) return 'ranger';
  if (n.startsWith('плут') || n.startsWith('разбойник')) return 'rogue';
  if (n.startsWith('чародей')) return 'sorcerer';
  if (n.startsWith('колдун')) return 'warlock';
  if (n.startsWith('волшебник') || n.startsWith('маг')) return 'wizard';
  return null;
}

export function catalogRaceId(raceName) {
  const n = String(raceName || '').trim().toLowerCase();
  if (n.includes('полуэльф')) return 'halfelf';
  if (n.includes('полуорк')) return 'halforc';
  if (n.includes('полурослик')) return 'halfling';
  if (n.includes('эльф')) return 'elf';
  if (n.includes('дварф')) return 'dwarf';
  if (n.includes('гном')) return 'gnome';
  if (n.includes('дракон')) return 'dragonborn';
  if (n.includes('тифлинг')) return 'tiefling';
  if (n.includes('человек')) return 'human';
  return null;
}

/* ---------- Бонусы расы (как в dnd_rules.py бэкенда) ---------- */

const RACE_BONUSES = {
  'человек': { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
  'человек (вариант)': {},
  'эльф': { dex: 2, wis: 1 },
  'эльф (лесной)': { dex: 2, wis: 1 },
  'лесной эльф': { dex: 2, wis: 1 },
  'эльф (высший)': { dex: 2, int: 1 },
  'эльф высший': { dex: 2, int: 1 },
  'высший эльф': { dex: 2, int: 1 },
  'дварф': { con: 2, wis: 1 },
  'дварф (холмовой)': { con: 2, wis: 1 },
  'холмовой дварф': { con: 2, wis: 1 },
  'дварф (горный)': { con: 2, str: 2 },
  'горный дварф': { con: 2, str: 2 },
  'полурослик': { dex: 2, cha: 1 },
  'полурослик легконогий': { dex: 2, cha: 1 },
  'полурослик-легконогий': { dex: 2, cha: 1 },
  'драконорожденный': { str: 2, cha: 1 },
  'драконорождённый': { str: 2, cha: 1 },
  'полуорк': { str: 2, con: 1 },
  'тифлинг': { cha: 2, int: 1 },
  'гном': { int: 2, con: 1 },
  'лесной гном': { int: 2, con: 1 },
  'скальный гном': { int: 2, con: 1 },
  'полуэльф': { cha: 2 },
};

export function racialBonuses(raceName) {
  const key = String(raceName || '').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(RACE_BONUSES, key)) return { ...RACE_BONUSES[key] };
  if (key.includes('полуэльф')) return { cha: 2 };
  if (key.includes('полуорк')) return { str: 2, con: 1 };
  if (key.includes('полурослик')) return { dex: 2, cha: 1 };
  if (key.includes('эльф')) return { dex: 2, wis: 1 };
  if (key.includes('дварф')) return { con: 2, wis: 1 };
  if (key.includes('гном')) return { int: 2, con: 1 };
  if (key.includes('дракон')) return { str: 2, cha: 1 };
  if (key.includes('тифлинг')) return { cha: 2, int: 1 };
  if (key.includes('человек')) return { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 };
  return {};
}

/* ---------- КД и хиты (формулы бэкенда: 10 + Лов, кость хитов + Тел) ---------- */

const HIT_DICE = {
  barbarian: 12, fighter: 10, paladin: 10, ranger: 10, bard: 8, cleric: 8,
  druid: 8, monk: 8, rogue: 8, warlock: 8, sorcerer: 6, wizard: 6,
};
const CLASS_ACC_OVERRIDE = { 'Боец': 'бойца', 'Маг': 'мага', 'Разбойник': 'разбойника' };

function classAcc(className) {
  if (CLASS_ACC_OVERRIDE[className]) return CLASS_ACC_OVERRIDE[className];
  const cls = findClass(catalogClassId(className));
  return cls ? cls.acc : String(className || '').toLowerCase();
}

export function recalculateVitals(scores, className) {
  const hitDie = HIT_DICE[catalogClassId(className)] || 8;
  const dexMod = mod(scores.dex);
  const conMod = mod(scores.con);
  return { ac: 10 + dexMod, hp: Math.max(1, hitDie + conMod), hitDie, dexMod, conMod };
}

export function vitalsNotes(scores, className) {
  const { hitDie, dexMod, conMod } = recalculateVitals(scores, className);
  let acNote;
  if (dexMod > 0) acNote = `10 + ${dexMod} за Ловкость`;
  else if (dexMod < 0) acNote = `10 − ${Math.abs(dexMod)} за Ловкость`;
  else acNote = '10, Ловкость не даёт бонуса';

  let conPart = '';
  if (conMod > 0) conPart = ` + ${conMod} за Телосложение`;
  else if (conMod < 0) conPart = ` − ${Math.abs(conMod)} за Телосложение`;
  return { acNote, hpNote: `${hitDie} за ${classAcc(className)}${conPart}` };
}

/* ---------- Имена и даты ---------- */

function hashString(value) {
  let h = 0;
  const s = String(value);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function pickHeroName(raceName, seed) {
  const race = findRace(catalogRaceId(raceName));
  const names = race && race.names && race.names.length ? race.names : ['Герой'];
  return names[hashString(seed) % names.length];
}

export function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function heroSubtitle(hero) {
  const cls = String(hero.className || '').toLowerCase();
  return `${hero.race}, ${cls}, 1 уровень`;
}

export function formatHeroDate(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function heroDateKey(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/* ---------- localStorage ---------- */

function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function normalizeScores(raw) {
  const scores = {};
  ABILITIES.forEach(({ key }) => {
    scores[key] = Number(raw && raw[key]) || 0;
  });
  return scores;
}

function loadEdits() {
  const value = readJSON(LS_EDITS, {});
  return value && typeof value === 'object' ? value : {};
}

function loadNameMap() {
  const value = readJSON(LS_NAMES, {});
  return value && typeof value === 'object' ? value : {};
}

export function loadLocalHeroes() {
  const list = readJSON(LS_LOCAL, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && item.id)
    .map((item) => ({
      id: String(item.id),
      numericId: null,
      source: 'local',
      name: item.name || pickHeroName(item.race, item.id),
      race: item.race || '',
      className: item.className || '',
      scores: normalizeScores(item.scores),
      ac: Number(item.ac) || 0,
      hp: Number(item.hp) || 0,
      createdAt: item.createdAt || null,
      edited: Boolean(item.edited),
    }));
}

function writeLocalHeroes(list) {
  localStorage.setItem(LS_LOCAL, JSON.stringify(list));
}

export function saveLocalHero(hero) {
  const list = readJSON(LS_LOCAL, []);
  const safeList = Array.isArray(list) ? list : [];
  const id = hero.id && String(hero.id).startsWith('local-') ? String(hero.id) : `local-${makeId()}`;
  const record = {
    id,
    name: hero.name || pickHeroName(hero.race, id),
    race: hero.race || '',
    className: hero.className || '',
    scores: normalizeScores(hero.scores),
    ac: Number(hero.ac) || 0,
    hp: Number(hero.hp) || 0,
    createdAt: hero.createdAt || new Date().toISOString(),
    edited: Boolean(hero.edited),
  };
  const index = safeList.findIndex((item) => String(item.id) === id);
  if (index >= 0) safeList[index] = record;
  else safeList.unshift(record);
  writeLocalHeroes(safeList);
  return { ...record, numericId: null, source: 'local' };
}

function removeLocalHero(id) {
  const list = readJSON(LS_LOCAL, []);
  if (!Array.isArray(list)) return;
  writeLocalHeroes(list.filter((item) => String(item.id) !== String(id)));
}

export function saveHeroEdit(id, patch) {
  const edits = loadEdits();
  edits[String(id)] = { ...(edits[String(id)] || {}), ...patch };
  localStorage.setItem(LS_EDITS, JSON.stringify(edits));
}

function clearHeroEdit(id) {
  const edits = loadEdits();
  if (edits[String(id)]) {
    delete edits[String(id)];
    localStorage.setItem(LS_EDITS, JSON.stringify(edits));
  }
}

function applyEdit(hero) {
  if (hero.source !== 'server') return hero;
  const edit = loadEdits()[hero.id];
  if (!edit) return hero;
  return {
    ...hero,
    scores: { ...hero.scores, ...(edit.scores || {}) },
    ac: edit.ac ?? hero.ac,
    hp: edit.hp ?? hero.hp,
    edited: true,
  };
}

function forgetName(id) {
  const map = loadNameMap();
  if (map[String(id)]) {
    delete map[String(id)];
    localStorage.setItem(LS_NAMES, JSON.stringify(map));
  }
}

function resolveHeroName(hero) {
  if (hero.name) return hero;
  const map = loadNameMap();
  let name = map[hero.id];
  if (!name) {
    name = pickHeroName(hero.race, `${hero.id}-${hero.race}`);
    map[hero.id] = name;
    localStorage.setItem(LS_NAMES, JSON.stringify(map));
  }
  return { ...hero, name };
}

/* ---------- Нормализация ответов сервера ---------- */

function fromRawHero(raw, overrides = {}) {
  const scores = {};
  ABILITIES.forEach(({ key }) => {
    scores[key] = Number(raw && raw[KEY_RU[key]]) || 0;
  });
  const numericId = raw && raw.id != null ? raw.id : null;
  return {
    id: overrides.id ?? String(numericId),
    numericId: overrides.numericId !== undefined ? overrides.numericId : numericId,
    source: overrides.source ?? 'server',
    name: overrides.name ?? '',
    race: (raw && raw['Раса']) || '',
    className: (raw && raw['Класс']) || '',
    scores,
    ac: Number(raw && raw['КД']) || 0,
    hp: Number(raw && raw['МаксХП']) || 0,
    createdAt: overrides.createdAt !== undefined ? overrides.createdAt : ((raw && raw.created_at) || null),
    edited: false,
  };
}

export function fromServerHero(raw) {
  const hero = fromRawHero(raw);
  return applyEdit(resolveHeroName(hero));
}

export function fromBatchHero(raw, index = 0) {
  const id = `batch-${makeId()}`;
  const hero = fromRawHero(raw, { id, source: 'batch', numericId: null, createdAt: null });
  return { ...hero, name: pickHeroName(hero.race, `${id}-${index}`) };
}

/* ---------- Загрузка, сохранение, удаление ---------- */

function byCreatedDesc(a, b) {
  const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
  const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
  return tb - ta;
}

export async function loadAllHeroes() {
  let serverHeroes = [];
  let serverError = null;
  try {
    const data = await api.getMyHeroes();
    serverHeroes = (data.heroes || []).map(fromServerHero);
  } catch (error) {
    serverError = error;
  }
  const localHeroes = loadLocalHeroes();
  return { heroes: [...serverHeroes, ...localHeroes].sort(byCreatedDesc), serverError };
}

export async function getHeroById(id) {
  const rawId = String(id || '');
  if (rawId.startsWith('local-')) {
    return loadLocalHeroes().find((hero) => hero.id === rawId) || null;
  }
  if (!/^\d+$/.test(rawId)) return null;
  const raw = await api.getHero(rawId);
  return fromServerHero(raw);
}

export async function deleteHero(hero) {
  if (hero.source === 'server') {
    await api.deleteHero(hero.numericId);
    clearHeroEdit(hero.id);
    forgetName(hero.id);
  } else {
    removeLocalHero(hero.id);
  }
}

export function persistHeroEdit(hero) {
  if (hero.source === 'local') {
    return saveLocalHero({ ...hero, edited: true });
  }
  saveHeroEdit(hero.id, { scores: hero.scores, ac: hero.ac, hp: hero.hp });
  return { ...hero, edited: true };
}

// Проверяет новые характеристики и пересчитывает КД и хиты.
export function applyScores(hero, editedScores) {
  const numeric = {};
  ABILITIES.forEach(({ key }) => {
    numeric[key] = Number(editedScores[key]);
  });
  const result = validate(numeric);
  if (!result.valid) return { error: result.errors[0].message };
  const vitals = recalculateVitals(numeric, hero.className);
  const updated = { ...hero, scores: numeric, ac: vitals.ac, hp: vitals.hp };
  return { hero: persistHeroEdit(updated) };
}

/* ---------- Экспорт и печать ---------- */

export function heroToExportObject(hero) {
  return {
    'Имя': hero.name || '',
    'Раса': hero.race,
    'Класс': hero.className,
    'Сил': hero.scores.str,
    'Лов': hero.scores.dex,
    'Тел': hero.scores.con,
    'Инт': hero.scores.int,
    'Муд': hero.scores.wis,
    'Хар': hero.scores.cha,
    'КД': hero.ac,
    'МаксХП': hero.hp,
  };
}

function safeFileName(hero) {
  const base = hero.name || hero.race || 'hero';
  return String(base).replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'hero';
}

function downloadBlob(content, type, filename) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadHeroCSV(hero) {
  const row = heroToExportObject(hero);
  const headers = Object.keys(row);
  const escape = (value) => {
    const s = String(value ?? '');
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = `${headers.join(';')}\r\n${headers.map((h) => escape(row[h])).join(';')}`;
  downloadBlob(`\uFEFF${csv}`, 'text/csv;charset=utf-8;', `character-${safeFileName(hero)}.csv`);
}

export function downloadHeroJSON(hero) {
  const data = {
    ...heroToExportObject(hero),
    id: hero.id,
    created_at: hero.createdAt,
  };
  downloadBlob(JSON.stringify(data, null, 2), 'application/json;charset=utf-8', `character-${safeFileName(hero)}.json`);
}

export { ABILITIES, KEY_RU, RU_KEY, signed };
