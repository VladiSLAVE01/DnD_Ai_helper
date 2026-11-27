/*
Справочники рас и классов D&D 5e (Книга игрока).
Сейчас лежат на фронте; в рабочей версии придут с бэкенда:
GET /api/races и GET /api/classes (требование F-BE-08).
*/
export const ABILITIES = [
  { key: "str", short: "СИЛ", name: "Сила" },
  { key: "dex", short: "ЛОВ", name: "Ловкость" },
  { key: "con", short: "ТЕЛ", name: "Телосложение" },
  { key: "int", short: "ИНТ", name: "Интеллект" },
  { key: "wis", short: "МДР", name: "Мудрость" },
  { key: "cha", short: "ХАР", name: "Харизма" }
];

// bonus: фиксированные бонусы расы; flex: сколько +1 игрок распределяет сам (полуэльф)
export const RACES = [
  { id: "human", name: "Человек", bonus: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
    text: "Самая многочисленная и разносторонняя раса. Хорош в любом классе.",
    names: ["Алрик", "Мира", "Торвальд", "Элина", "Каспар", "Ивета"] },
  { id: "elf", name: "Эльф", bonus: { dex: 2 },
    text: "Изящные и долгоживущие, с острыми чувствами и тёмным зрением.",
    names: ["Аэлар", "Лиара", "Тиндрил", "Шава", "Эрван", "Ниэль"] },
  { id: "dwarf", name: "Дварф", bonus: { con: 2 },
    text: "Крепкие воины и мастера кузниц. Тёмное зрение и сопротивление яду.",
    names: ["Гарда", "Торбин", "Хильда", "Брам", "Ригна", "Даин"] },
  { id: "halfling", name: "Полурослик", bonus: { dex: 2 },
    text: "Небольшие, ловкие и удачливые. Умеют ускользать от опасности.",
    names: ["Мерри", "Кора", "Пип", "Лидда", "Родо", "Бри"] },
  { id: "dragonborn", name: "Драконорождённый", bonus: { str: 2, cha: 1 },
    text: "Потомки драконов с дыхательным оружием и сопротивлением стихии.",
    names: ["Аркан", "Сора", "Медраш", "Кава", "Торинн", "Бирен"] },
  { id: "gnome", name: "Гном", bonus: { int: 2 },
    text: "Любознательные изобретатели и иллюзионисты, устойчивые к магии.",
    names: ["Фибл", "Нисса", "Боддин", "Вира", "Зук", "Элла"] },
  { id: "halfelf", name: "Полуэльф", bonus: { cha: 2 }, flex: 2,
    text: "Сочетают обаяние эльфов и гибкость людей.",
    names: ["Сайрен", "Илва", "Ревен", "Тесса", "Лорен", "Айрис"] },
  { id: "halforc", name: "Полуорк", bonus: { str: 2, con: 1 },
    text: "Сильные и выносливые, не сдаются даже на грани смерти.",
    names: ["Грош", "Ханна", "Ульгар", "Ширра", "Догг", "Арра"] },
  { id: "tiefling", name: "Тифлинг", bonus: { cha: 2, int: 1 },
    text: "Потомки людей с примесью инфернальной крови, устойчивы к огню.",
    names: ["Мордай", "Ния", "Скамос", "Кривия", "Акмен", "Орианна"] }
];

/*
  hitDie: кость хитов; priority: порядок важности характеристик для класса;
  armor: стартовая защита 1 уровня (упрощённо, по стандартному снаряжению).
    type "armor": base + Ловкость (не больше dexCap, null = без ограничения)
    type "unarmored": 10 + Ловкость + extra (Варвар: Телосложение, Монах: Мудрость)
*/
export const CLASSES = [
  { id: "barbarian", name: "Варвар", acc: "варвара", hitDie: 12,
    priority: ["str", "con", "dex", "wis", "cha", "int"],
    armor: { type: "unarmored", extra: "con", label: "без доспехов" },
    text: "Яростный воин, который полагается на силу и выносливость." },
  { id: "bard", name: "Бард", acc: "барда", hitDie: 8,
    priority: ["cha", "dex", "con", "wis", "int", "str"],
    armor: { type: "armor", base: 11, dexCap: null, label: "кожаный доспех" },
    text: "Вдохновляет союзников музыкой и магией слова." },
  { id: "cleric", name: "Жрец", acc: "жреца", hitDie: 8,
    priority: ["wis", "con", "str", "cha", "int", "dex"],
    armor: { type: "armor", base: 14, dexCap: 2, shield: 2, label: "чешуйчатый доспех и щит" },
    text: "Служитель божества: лечит союзников и носит прочную броню." },
  { id: "druid", name: "Друид", acc: "друида", hitDie: 8,
    priority: ["wis", "con", "dex", "int", "cha", "str"],
    armor: { type: "armor", base: 11, dexCap: null, shield: 2, label: "кожаный доспех и деревянный щит" },
    text: "Хранитель природы, может принимать облик зверей." },
  { id: "fighter", name: "Воин", acc: "воина", hitDie: 10,
    priority: ["str", "con", "dex", "wis", "cha", "int"],
    armor: { type: "armor", base: 16, dexCap: 0, label: "кольчуга" },
    text: "Мастер оружия и доспехов, надёжен в любом бою." },
  { id: "monk", name: "Монах", acc: "монаха", hitDie: 8,
    priority: ["dex", "wis", "con", "str", "int", "cha"],
    armor: { type: "unarmored", extra: "wis", label: "без доспехов" },
    text: "Сражается без оружия и доспехов, полагаясь на ловкость и мудрость." },
  { id: "paladin", name: "Паладин", acc: "паладина", hitDie: 10,
    priority: ["str", "cha", "con", "wis", "dex", "int"],
    armor: { type: "armor", base: 16, dexCap: 0, label: "кольчуга" },
    text: "Святой воин, связанный клятвой. Сочетает силу и божественную магию." },
  { id: "ranger", name: "Следопыт", acc: "следопыта", hitDie: 10,
    priority: ["dex", "wis", "con", "str", "int", "cha"],
    armor: { type: "armor", base: 14, dexCap: 2, label: "чешуйчатый доспех" },
    text: "Охотник и разведчик, лучше всех знает дикие земли." },
  { id: "rogue", name: "Плут", acc: "плута", hitDie: 8,
    priority: ["dex", "int", "con", "cha", "wis", "str"],
    armor: { type: "armor", base: 11, dexCap: null, label: "кожаный доспех" },
    text: "Скрытный и ловкий, наносит точные удары исподтишка." },
  { id: "sorcerer", name: "Чародей", acc: "чародея", hitDie: 6,
    priority: ["cha", "con", "dex", "wis", "int", "str"],
    armor: { type: "armor", base: 10, dexCap: null, label: "без доспехов" },
    text: "Владеет врождённой магией, которая течёт в его крови." },
  { id: "warlock", name: "Колдун", acc: "колдуна", hitDie: 8,
    priority: ["cha", "con", "dex", "wis", "int", "str"],
    armor: { type: "armor", base: 11, dexCap: null, label: "кожаный доспех" },
    text: "Получает силу по договору с могущественным покровителем." },
  { id: "wizard", name: "Волшебник", acc: "волшебника", hitDie: 6,
    priority: ["int", "con", "dex", "wis", "cha", "str"],
    armor: { type: "armor", base: 10, dexCap: null, label: "без доспехов" },
    text: "Изучает магию по книгам и знает больше всех заклинаний." }
];
