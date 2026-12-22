import { useState } from 'react';
import { ABILITIES } from '../utils/catalog';
import { mod, signed } from '../utils/rules';
import { racialBonuses, recalculateVitals, vitalsNotes } from '../utils/heroes';

const MIN_SCORE = 3;
const MAX_SCORE = 20;

function parseScore(value) {
  if (value === '' || value === null || value === undefined) return NaN;
  return Number(value);
}

function barWidth(score) {
  const clamped = Number.isFinite(score) ? Math.max(MIN_SCORE, Math.min(MAX_SCORE, score)) : MIN_SCORE;
  const pct = ((clamped - MIN_SCORE) / (MAX_SCORE - MIN_SCORE)) * 100;
  return Math.max(4, pct);
}

export function AbilitiesBlock({
  hero,
  editing = false,
  editedScores = {},
  onChange,
  invalidKeys = [],
  idPrefix = 'sheet',
}) {
  const [helpOpen, setHelpOpen] = useState(false);
  const bonus = racialBonuses(hero.race);
  const bonusKeys = Object.keys(bonus).filter((key) => bonus[key]);
  const bonusParts = bonusKeys.length === 6
    ? ['+1 ко всем характеристикам']
    : ABILITIES.filter((ab) => bonus[ab.key]).map((ab) => `+${bonus[ab.key]} ${ab.short}`);
  const helpId = `${idPrefix}-abilities-help`;

  return (
    <section className="block" aria-labelledby={`${idPrefix}-abilities`}>
      <div className="block__head">
        <h3 id={`${idPrefix}-abilities`}>Характеристики</h3>
        <button
          className="qmark"
          type="button"
          aria-label="Что такое характеристики и модификаторы"
          aria-controls={helpId}
          aria-expanded={helpOpen}
          onClick={() => setHelpOpen((open) => !open)}
        >
          <span aria-hidden="true">?</span>
        </button>
      </div>
      <div className="help" id={helpId} hidden={!helpOpen}>
        Характеристики принимают значения от 3 до 20. Чтобы получить модификатор, вычтите из значения 10, разделите пополам и округлите вниз. Например, 16 даёт +3.
      </div>

      <div className="abil" role="list">
        {ABILITIES.map((ab) => {
          const raceBonus = bonus[ab.key] || 0;
          const raw = editing ? editedScores[ab.key] : hero.scores[ab.key];
          const numeric = parseScore(raw);
          const valid = Number.isFinite(numeric);
          const invalid = editing && invalidKeys.includes(ab.key);

          return (
            <div
              key={ab.key}
              className={`row${raceBonus ? ' has-bonus' : ''}${editing ? ' is-editing' : ''}`}
              role="listitem"
            >
              <div className="row__name">
                <b>{ab.name}</b>
                <span className="row__short" aria-hidden="true">{ab.short}</span>
                {raceBonus > 0 && (
                  <span className="tag" aria-label={`Бонус расы +${raceBonus}`}>+{raceBonus}</span>
                )}
              </div>
              <div className="row__bar" aria-hidden="true">
                <i style={{ width: `${barWidth(numeric)}%` }} />
              </div>
              <div className="row__val">
                {editing ? (
                  <input
                    type="number"
                    className="row__input"
                    id={`${idPrefix}-score-${ab.key}`}
                    inputMode="numeric"
                    min={MIN_SCORE}
                    max={MAX_SCORE}
                    step="1"
                    value={raw ?? ''}
                    aria-label={`${ab.name}, значение от ${MIN_SCORE} до ${MAX_SCORE}`}
                    aria-invalid={invalid || undefined}
                    onChange={(event) => onChange && onChange(ab.key, event.target.value)}
                  />
                ) : (
                  raw
                )}
              </div>
              <span className="row__mod">{valid ? signed(mod(numeric)) : '—'}</span>
            </div>
          );
        })}
      </div>

      {bonusParts.length > 0 && (
        <p className="bonusline">
          Бонусы расы ({String(hero.race || '').toLowerCase()}): <b>{bonusParts.join(', ')}</b>
        </p>
      )}
    </section>
  );
}

export function VitalsBlock({
  hero,
  editing = false,
  scores = null,
  idPrefix = 'sheet',
}) {
  const [open, setOpen] = useState({ ac: false, hp: false });
  const activeScores = editing && scores ? scores : hero.scores;
  const vitals = recalculateVitals(activeScores, hero.className);
  const notes = vitalsNotes(activeScores, hero.className);
  const ac = editing ? vitals.ac : hero.ac;
  const hp = editing ? vitals.hp : hero.hp;
  const acHelpId = `${idPrefix}-ac-help`;
  const hpHelpId = `${idPrefix}-hp-help`;

  return (
    <section className="block" aria-labelledby={`${idPrefix}-vitals`}>
      <div className="block__head">
        <h3 id={`${idPrefix}-vitals`}>Защита и здоровье</h3>
      </div>
      <div className="vit">
        <div className="vline">
          <div className="vline__text">
            <span className="vline__label">
              Класс доспеха{' '}
              <button
                className="qmark qmark--sm"
                type="button"
                aria-label="Пояснение — класс доспеха"
                aria-controls={acHelpId}
                aria-expanded={open.ac}
                onClick={() => setOpen((prev) => ({ ...prev, ac: !prev.ac }))}
              >
                <span aria-hidden="true">?</span>
              </button>
            </span>
            <small>{notes.acNote}</small>
          </div>
          <strong>{ac}</strong>
        </div>
        <div className="help" id={acHelpId} hidden={!open.ac}>
          Класс доспеха (КД) показывает, насколько трудно по вам попасть. Противник должен выбросить столько же или больше.
        </div>

        <div className="vline">
          <div className="vline__text">
            <span className="vline__label">
              Хиты{' '}
              <button
                className="qmark qmark--sm"
                type="button"
                aria-label="Пояснение — хиты"
                aria-controls={hpHelpId}
                aria-expanded={open.hp}
                onClick={() => setOpen((prev) => ({ ...prev, hp: !prev.hp }))}
              >
                <span aria-hidden="true">?</span>
              </button>
            </span>
            <small>{notes.hpNote}</small>
          </div>
          <strong>{hp}</strong>
        </div>
        <div className="help" id={hpHelpId} hidden={!open.hp}>
          Хиты (ХП) показывают, сколько урона выдержит персонаж. На 1 уровне это максимум кости хитов класса плюс модификатор Телосложения.
        </div>
      </div>
    </section>
  );
}
