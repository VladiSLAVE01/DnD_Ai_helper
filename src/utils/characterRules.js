
export function getModifier(score) {
  return Math.floor((score - 10) / 2);
}


export function formatModifier(modifier) {
  return modifier >= 0 ? `+${modifier}` : `${modifier}`;
}


export function validateScores(scores) {
  return Object.values(scores).every(
    (score) =>
      Number.isInteger(score) &&
      score >= 3 &&
      score <= 20
  );
}


export function rollAbility() {
  const rolls = Array.from(
    { length: 4 },
    () => Math.floor(Math.random() * 6) + 1
  );

  rolls.sort((a, b) => a - b);

  return rolls[1] + rolls[2] + rolls[3];
}


export function generateAbilities() {
  return {
    str: rollAbility(),
    dex: rollAbility(),
    con: rollAbility(),
    int: rollAbility(),
    wis: rollAbility(),
    cha: rollAbility(),
  };
}



export function applyRaceBonus(scores, race) {
  const result = { ...scores };

  for (const ability in race.bonus) {
    result[ability] += race.bonus[ability];
  }

  return result;
}


export function findRace(id, races) {
  return races.find((race) => race.id === id);
}

export function findClass(id, classes) {
  return classes.find((characterClass) => characterClass.id === id);
}


export function calculateDefense(scores, characterClass) {
  const dexModifier = getModifier(scores.dex);

  // Базовый КД без брони
  const armorClass = 10 + dexModifier;

  // Максимальное ХП на первом уровне
  const hitPoints =
    characterClass.hitDie + getModifier(scores.con);

  return {
    armorClass,
    hitPoints: Math.max(1, hitPoints),
  };
}


export function generateCharacter(race, characterClass) {
  // Генерируем характеристики
  const baseScores = generateAbilities();

  // Применяем расовые бонусы
  const finalScores = applyRaceBonus(baseScores, race);

  // Рассчитываем КД и ХП
  const defense = calculateDefense(
    finalScores,
    characterClass
  );

  // Создаём персонажа
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: "Новый персонаж",
    race: race.name,
    raceId: race.id,
    class: characterClass.name,
    classId: characterClass.id,
    level: 1,
    baseScores,
    scores: finalScores,
    armorClass: defense.armorClass,
    hitPoints: defense.hitPoints,
  };
}
