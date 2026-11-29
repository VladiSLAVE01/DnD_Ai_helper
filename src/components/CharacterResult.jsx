
import { ABILITIES } from "../data/characterOptions";
import { getModifier, formatModifier } from "../utils/characterRules";
import { useState } from "react";

function CharacterResult({ character, onSave }) {
    const [isSaved, setIsSaved] = useState(false);
  if (!character) {
    return (
      <section className="panel character-result">
        <h2>Ваш персонаж</h2>
        <p className="muted">
          Выберите расу и класс, затем нажмите
          «Сгенерировать персонажа».
        </p>
      </section>
    );
  }

  return (
    <section className="panel character-result">
      <div className="character-result-header">
        <div>
          <h2>{character.name}</h2>
          <p className="muted">
            {character.race} · {character.class}
          </p>
        </div>

        <span className="character-level">
          Уровень {character.level}
        </span>
      </div>

      <h3>Характеристики</h3>

      <div className="character-stats">
        {ABILITIES.map((ability) => {
          const score = character.scores[ability.id];
          const modifier = getModifier(score);

          return (
            <div className="stat-card" key={ability.id}>
              <span className="muted">{ability.name}</span>
              <strong>{score}</strong>
              <span className="stat-modifier">
                {formatModifier(modifier)}
              </span>
            </div>
          );
        })}
      </div>

      <h3>Боевые показатели</h3>

      <div className="character-defense">
        <div className="character-defense-item">
          <span className="muted">Класс брони</span>
          <strong>{character.armorClass}</strong>
        </div>

        <div className="character-defense-item">
          <span className="muted">Очки здоровья</span>
          <strong>{character.hitPoints}</strong>
        </div>
      </div>

      <button
  className="button button-primary character-save-button"
  type="button"
  onClick={() => {
    onSave(character);
    setIsSaved(true);
  }}
>
  Сохранить персонажа
</button>

{isSaved && (
  <p className="success-message">
    ✓ Персонаж успешно сохранён!
  </p>
)}
    </section>
  );
}

export default CharacterResult;
