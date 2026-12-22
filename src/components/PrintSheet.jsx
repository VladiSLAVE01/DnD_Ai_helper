import { createPortal } from 'react-dom';
import { ABILITIES } from '../utils/catalog';
import { mod, signed } from '../utils/rules';
import { heroSubtitle, racialBonuses } from '../utils/heroes';

/*
  Печатная версия листа A4. Рендерится прямым потомком body через портал:
  print.css скрывает всё, кроме article.character-print, через body:has(> .character-print).
*/
export default function PrintSheet({ hero }) {
  if (!hero) return null;
  const bonus = racialBonuses(hero.race);

  return createPortal(
    <article className="character-print">
      <header className="character-print__head">
        <h1>{hero.name}</h1>
        <p>{heroSubtitle(hero)}</p>
      </header>

      <dl className="character-print__vitals">
        <div>
          <dt>Класс доспеха</dt>
          <dd>{hero.ac}</dd>
        </div>
        <div>
          <dt>Хиты</dt>
          <dd>{hero.hp}</dd>
        </div>
      </dl>

      <section>
        <h2>Характеристики</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Характеристика</th>
              <th scope="col">Значение</th>
              <th scope="col">Модификатор</th>
              <th scope="col">Бонус расы</th>
            </tr>
          </thead>
          <tbody>
            {ABILITIES.map((ab) => {
              const score = hero.scores[ab.key];
              const raceBonus = bonus[ab.key] || 0;
              return (
                <tr key={ab.key}>
                  <th scope="row">{ab.name}</th>
                  <td>{score}</td>
                  <td>{signed(mod(score))}</td>
                  <td>{raceBonus ? `+${raceBonus}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Заметки</h2>
        <div className="character-print__lines" aria-hidden="true">
          <div />
          <div />
          <div />
          <div />
        </div>
      </section>
    </article>,
    document.body,
  );
}
