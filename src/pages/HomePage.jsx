import { useState } from 'react';
import { RACES, CLASSES, ABILITIES } from '../utils/catalog'; 
import { generate } from '../utils/rules'; 

export default function HomePage() {
  const [race, setRace] = useState('random');
  const [cls, setCls] = useState('random');
  const [character, setCharacter] = useState(null); 
  const [isLoading, setIsLoading] = useState(false); 

  const handleGenerate = (e) => {
    if (e) e.preventDefault(); 
    setIsLoading(true); 
    setCharacter(null); 

    setTimeout(() => {
      const params = { race, cls };
      const newCharacter = generate(params); 
      setCharacter(newCharacter); 
      setIsLoading(false); 
    }, 1000);
  };

  const handleSave = () => {
    if (!character) return;
    const saved = JSON.parse(localStorage.getItem('cg.characters') || '[]');
    const newChar = { ...character, id: Math.floor(Math.random() * 10000).toString() };
    saved.push(newChar);
    localStorage.setItem('cg.characters', JSON.stringify(saved));
    alert('Персонаж сохранен в вашем браузере!');
  };

  const handleExport = () => {
    if (!character) return;
    const dataStr = JSON.stringify(character, null, 2); 
    const blob = new Blob([dataStr], { type: "application/json" }); 
    const url = URL.createObjectURL(blob); 
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `character-${character.name}.json`; 
    a.click(); 
    URL.revokeObjectURL(url); 
  };

  return (
    <main id="main" className="page" tabIndex="-1">
      <div className="page__head">
        <h1>Создание персонажа</h1>
        <p>Выберите расу и класс или оставьте «Случайно». Характеристики подберёт нейросеть, а проверка правил D&amp;D 5e посчитает модификаторы, класс доспеха и хиты.</p>
      </div>

      <div className="layout">
        <form className="panel params" onSubmit={handleGenerate}>
          <h2 className="panel__title">Параметры</h2>

          <div className="field">
            <div className="field__top">
              <label htmlFor="race">Раса</label>
              <button type="button" className="link" onClick={() => setRace('random')}>Выбрать случайно</button>
            </div>
            <div className="select">
              <select id="race" value={race} onChange={e => setRace(e.target.value)}>
                <option value="random">Случайно</option>
                {RACES.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <svg aria-hidden="true"><use href="#i-chevron"/></svg>
            </div>
            <div className="desc">
              {race === 'random' ? (
                <>
                  <span className="desc__name">Случайная раса</span>
                  <span>Раса выпадет при генерации, её бонусы применятся автоматически.</span>
                </>
              ) : (
                <>
                  <span className="desc__name">{RACES.find(r => r.id === race)?.name}</span>
                  <span>{RACES.find(r => r.id === race)?.text}</span>
                </>
              )}
            </div>
          </div>

          <div className="field">
            <div className="field__top">
              <label htmlFor="cls">Класс</label>
              <button type="button" className="link" onClick={() => setCls('random')}>Выбрать случайно</button>
            </div>
            <div className="select">
              <select id="cls" value={cls} onChange={e => setCls(e.target.value)}>
                <option value="random">Случайно</option>
                {CLASSES.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <svg aria-hidden="true"><use href="#i-chevron"/></svg>
            </div>
            <div className="desc">
              {cls === 'random' ? (
                <>
                  <span className="desc__name">Случайный класс</span>
                  <span>Класс выпадет при генерации, характеристики подстроятся под него.</span>
                </>
              ) : (
                <>
                  <span className="desc__name">{CLASSES.find(c => c.id === cls)?.name}</span>
                  <span>{CLASSES.find(c => c.id === cls)?.text}</span>
                </>
              )}
            </div>
          </div>

          <button type="submit" className="btn btn--roll" disabled={isLoading}>
            <span className="btn__die" aria-hidden="true"><svg><use href="#i-d20"/></svg></span>
            <span>{isLoading ? 'Генерируем…' : 'Сгенерировать персонажа'}</span>
          </button>
          <p className="hint">Займёт пару секунд. Генерировать можно сколько угодно раз.</p>
        </form>

        <section className="panel result" id="result">
          
          {isLoading && (
            <div className="state state--loading">
              <svg className="state__die is-rolling" aria-hidden="true"><use href="#i-d20"/></svg>
              <h2 className="state__title">Бросаем кости…</h2>
              <p className="state__text">Обычно это занимает пару секунд</p>
            </div>
          )}

          {!isLoading && !character && (
            <div className="state state--empty">
              <svg className="state__die" aria-hidden="true"><use href="#i-d20"/></svg>
              <h2 className="state__title">Здесь появится ваш персонаж</h2>
              <ol className="steps">
                <li>Выберите расу и класс или оставьте «Случайно».</li>
                <li>Нажмите «Сгенерировать персонажа».</li>
                <li>Сохраните понравившийся вариант или создайте ещё один.</li>
              </ol>
            </div>
          )}

          {!isLoading && character && (
            <article className="sheet is-new">
              <header className="sheet__head">
                <div className="sheet__who">
                  <h2 className="sheet__name">
                    {character.name}
                  </h2>
                  <p className="sheet__sub">
                    {RACES.find(r => r.id === character.raceId)?.name}, 
                    {' '}{CLASSES.find(c => c.id === character.classId)?.name.toLowerCase()}, 
                    {' '}{character.level} уровень
                  </p>
                </div>
              </header>

              <section className="block">
                <div className="block__head"><h3>Характеристики</h3></div>
                <div className="abil">
                  {ABILITIES.map(ab => {
                    const score = character.scores[ab.key];
                    const bonus = character.bonus[ab.key] || 0;
                    const mod = Math.floor((score - 10) / 2);
                    const modStr = mod >= 0 ? `+${mod}` : `${mod}`;
                    
                    return (
                      <div key={ab.key} className={`row ${bonus ? 'has-bonus' : ''}`}>
                        <span className="row__name">
                          <b>{ab.name}</b>
                          <span className="row__short">{ab.short}</span>
                          {bonus > 0 && <span className="tag">+{bonus}</span>}
                        </span>
                        <span className="row__bar"><i style={{width: `${(score/20)*100}%`}}></i></span>
                        <span className="row__val">{score}</span>
                        <span className="row__mod">{modStr}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="block">
                <div className="block__head"><h3>Защита и здоровье</h3></div>
                <div className="vit">
                  <div className="vline">
                    <div className="vline__text">
                      <span className="vline__label">Класс доспеха</span>
                      <small>{character.acNote}</small>
                    </div>
                    <strong>{character.ac}</strong>
                  </div>
                  <div className="vline">
                    <div className="vline__text">
                      <span className="vline__label">Хиты</span>
                      <small>{character.hpNote}</small>
                    </div>
                    <strong>{character.hp}</strong>
                  </div>
                </div>
              </section>

              <div className="actions">
                <button type="button" className="btn btn--primary" onClick={handleSave}>
                  <svg aria-hidden="true"><use href="#i-save"/></svg>
                  <span>Сохранить</span>
                </button>
                <button type="button" className="btn btn--secondary" onClick={handleGenerate}>
                  <svg aria-hidden="true"><use href="#i-redo"/></svg>
                  Ещё вариант
                </button>
                <button type="button" className="btn btn--ghost" onClick={handleExport}>
                  <svg aria-hidden="true"><use href="#i-download"/></svg>
                  Скачать JSON
                </button>
              </div>
              
            </article>
          )}
        </section>
      </div>
    </main>
  );
}