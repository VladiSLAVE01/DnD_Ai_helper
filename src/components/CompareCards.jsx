import { ABILITIES } from '../utils/catalog';
import { mod, signed } from '../utils/rules';
import { heroSubtitle } from '../utils/heroes';

/*
  Карточки сравнения персонажей: по каждой характеристике подсвечивается
  наибольшее значение (если максимум делят несколько персонажей — у всех).
*/
export default function ComparisonGrid({ heroes, renderAction, label = 'Карточки для сравнения' }) {
  const leaders = {};
  ABILITIES.forEach(({ key }) => {
    leaders[key] = Math.max(...heroes.map((hero) => hero.scores[key]));
  });

  return (
    <div className="comparison-grid" role="region" aria-label={label} tabIndex={0}>
      {heroes.map((hero) => (
        <article className="panel comparison-card" key={hero.id}>
          <header>
            <h3>{hero.name}</h3>
            <p>{heroSubtitle(hero)}</p>
          </header>
          <dl className="compare-abilities">
            {ABILITIES.map((ab) => {
              const value = hero.scores[ab.key];
              const leading = value === leaders[ab.key];
              return (
                <div key={ab.key} className={leading ? 'is-leading' : undefined}>
                  <dt>{ab.name}</dt>
                  <dd>
                    {leading && <span className="sr-only">Наибольшее значение </span>}
                    <b>{value}</b> <span>{signed(mod(value))}</span>
                  </dd>
                </div>
              );
            })}
          </dl>
          <dl className="history-card__stats">
            <div>
              <dt>Класс доспеха</dt>
              <dd>{hero.ac}</dd>
            </div>
            <div>
              <dt>Хиты</dt>
              <dd>{hero.hp}</dd>
            </div>
          </dl>
          {renderAction ? renderAction(hero) : null}
        </article>
      ))}
    </div>
  );
}
