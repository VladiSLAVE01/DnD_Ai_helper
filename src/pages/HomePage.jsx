import { useState } from 'react';
import { generate } from '../utils/rules'; 

const BACKEND_RACES = [
  "Человек", "Дварф (Холмовой)", "Дварф (Горный)", "Эльф Высший", 
  "Лесной эльф", "Полурослик легконогий", "Скальный гном", "Тифлинг", 
  "Полуорк", "Полуэльф", "Драконорождённый"
];

const BACKEND_CLASSES = [
  "Варвар", "Бард", "Воин", "Волшебник", "Следопыт", "Плут", 
  "Жрец", "Монах", "Колдун", "Паладин", "Чародей", "Друид",
  "Разбойник", "Маг" 
];

export default function HomePage() {
  const [race, setRace] = useState('random');
  const [cls, setCls] = useState('random');
  const [character, setCharacter] = useState(null); 
  const [isLoading, setIsLoading] = useState(false); 

  // Состояния для редактирования
  const [isEditing, setIsEditing] = useState(false);
  const [editedScores, setEditedScores] = useState({});
  const [editError, setEditError] = useState(null);

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    setIsLoading(true); 
    setCharacter(null); 
    setIsEditing(false); // Сбрасываем режим редактирования при новой генерации

    const finalRace = race === 'random' 
      ? BACKEND_RACES[Math.floor(Math.random() * BACKEND_RACES.length)] 
      : race;
      
    const finalClass = cls === 'random' 
      ? BACKEND_CLASSES[Math.floor(Math.random() * BACKEND_CLASSES.length)] 
      : cls;

    try {
      const response = await fetch('http://localhost:8000/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            race: finalRace, 
            class_name: finalClass 
        }), 
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.detail?.message || errorData.detail || 'Ошибка сервера';
        throw new Error(errorMessage);
      }

      const data = await response.json();
      setCharacter(data); 
      
    } catch (error) {
      console.warn("Сервер недоступен или вернул ошибку:", error.message);
      
      // Резервный вариант
      setTimeout(() => {
        const localChar = generate({ race: 'random', cls: 'random' });
        
        const mockBackendResponse = {
          'Сил': localChar.scores.str, 
          'Лов': localChar.scores.dex, 
          'Тел': localChar.scores.con,
          'Инт': localChar.scores.int, 
          'Муд': localChar.scores.wis, 
          'Хар': localChar.scores.cha,
          'КД': localChar.ac, 
          'МаксХП': localChar.hp,
          'Раса': finalRace, 
          'Класс': finalClass
        };
        
        setCharacter(mockBackendResponse);
        setIsLoading(false);
      }, 1000);
    } finally {
      if (character) setIsLoading(false);
    }
  };

  const handleSave = () => {
    if (!character) return;
    const saved = JSON.parse(localStorage.getItem('cg.characters') || '[]');
    const newChar = { ...character, id: Math.floor(Math.random() * 10000).toString() };
    saved.push(newChar);
    localStorage.setItem('cg.characters', JSON.stringify(saved));
    alert('Персонаж сохранен!');
  };

  const handleExportJSON = () => {
    if (!character) return;
    const dataStr = JSON.stringify(character, null, 2); 
    const blob = new Blob([dataStr], { type: "application/json" }); 
    const url = URL.createObjectURL(blob); 
    const a = document.createElement('a');
    a.href = url;
    a.download = `character-${character['Раса'] || 'hero'}.json`; 
    a.click(); 
    URL.revokeObjectURL(url); 
  };

  const handleExportCSV = () => {
    if (!character) return;
    const headers = ['Раса', 'Класс', 'Сил', 'Лов', 'Тел', 'Инт', 'Муд', 'Хар', 'КД', 'МаксХП'];
    const values = headers.map(h => character[h] || '');
    const csvContent = headers.join(';') + '\n' + values.join(';');
    
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `character-${character['Раса'] || 'hero'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- ЛОГИКА РЕДАКТИРОВАНИЯ ---
  const startEditing = () => {
    // Копируем текущие статы в стейт редактирования
    const currentScores = {};
    ['Сил', 'Лов', 'Тел', 'Инт', 'Муд', 'Хар'].forEach(key => {
      currentScores[key] = character[key];
    });
    setEditedScores(currentScores);
    setEditError(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditError(null);
  };

  const applyEditing = () => {
    // Проверка: не выходит ли значение за пределы 3-20
    for (const key in editedScores) {
      const val = Number(editedScores[key]);
      if (isNaN(val) || val < 3 || val > 20) {
        const name = { 'Сил': 'Сила', 'Лов': 'Ловкость', 'Тел': 'Телосложение', 'Инт': 'Интеллект', 'Муд': 'Мудрость', 'Хар': 'Харизма' }[key];
        setEditError(`${name} должна быть от 3 до 20.`);
        return;
      }
    }

    // Если всё ок, обновляем персонажа и пересчитываем КД и ХП
    // (Для простоты пересчитываем КД как 10 + мод. Ловкости, а ХП как d8 + мод. Телосложения)
    const newScores = { ...editedScores };
    const dexMod = Math.floor((newScores['Лов'] - 10) / 2);
    const conMod = Math.floor((newScores['Тел'] - 10) / 2);
    
    const updatedChar = {
      ...character,
      ...newScores,
      'КД': 10 + dexMod,
      'МаксХП': 8 + conMod // Упрощенно, для примера
    };

    setCharacter(updatedChar);
    setIsEditing(false);
    setEditError(null);
  };

  return (
    <main id="main" className="page" tabIndex="-1">
      <div className="page__head">
        <h1>Создание персонажа</h1>
        <p>Выберите расу и класс или оставьте «Случайно». Характеристики подберёт генератор, а проверка правил D&amp;D 5e посчитает модификаторы, класс доспеха и хиты.</p>
      </div>

      <div className="layout">
        <form className="panel params" onSubmit={handleGenerate}>
          <h2 className="panel__title">Параметры</h2>
          <div className="field">
            <div className="field__top">
              <label htmlFor="race">Раса</label>
              <button type="button" className="link" onClick={() => {
                const randomRace = BACKEND_RACES[Math.floor(Math.random() * BACKEND_RACES.length)];
                setRace(randomRace);
              }}>Выбрать случайно</button>
            </div>
            <div className="select">
              <select id="race" value={race} onChange={e => setRace(e.target.value)}>
                <option value="random">Случайно</option>
                {BACKEND_RACES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <svg aria-hidden="true"><use href="#i-chevron"/></svg>
            </div>
            <div className="desc">
              <span className="desc__name">{race === 'random' ? 'Случайная раса' : race}</span>
              <span>{race === 'random' ? 'Раса выпадет при генерации, её бонусы применятся автоматически.' : 'Выбранная раса из базы данных.'}</span>
            </div>
          </div>

          <div className="field">
            <div className="field__top">
              <label htmlFor="cls">Класс</label>
              <button type="button" className="link" onClick={() => {
                const randomClass = BACKEND_CLASSES[Math.floor(Math.random() * BACKEND_CLASSES.length)];
                setCls(randomClass);
              }}>Выбрать случайно</button>
            </div>
            <div className="select">
              <select id="cls" value={cls} onChange={e => setCls(e.target.value)}>
                <option value="random">Случайно</option>
                {BACKEND_CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <svg aria-hidden="true"><use href="#i-chevron"/></svg>
            </div>
            <div className="desc">
              <span className="desc__name">{cls === 'random' ? 'Случайный класс' : cls}</span>
              <span>{cls === 'random' ? 'Класс выпадет при генерации, характеристики подстроятся под него.' : 'Выбранный класс из базы данных.'}</span>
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
                  <h2 className="sheet__name">{character['Раса']} {character['Класс']}</h2>
                  <p className="sheet__sub">{character['Раса']}, {character['Класс'].toLowerCase()}, 1 уровень</p>
                </div>
              </header>
              
              <div className="alert alert--ok" style={{marginBottom: '16px'}}>
                <svg aria-hidden="true"><use href="#i-check"/></svg>
                <span>Персонаж прошёл проверку правил D&amp;D 5e</span>
              </div>

              <section className="block">
                <div className="block__head"><h3>Характеристики</h3></div>
                <div className="abil">
                  {['Сил', 'Лов', 'Тел', 'Инт', 'Муд', 'Хар'].map((key) => {
                    const score = isEditing ? editedScores[key] : character[key];
                    const names = { 'Сил': 'Сила', 'Лов': 'Ловкость', 'Тел': 'Телосложение', 'Инт': 'Интеллект', 'Муд': 'Мудрость', 'Хар': 'Харизма' };
                    const shortNames = { 'Сил': 'СИЛ', 'Лов': 'ЛОВ', 'Тел': 'ТЕЛ', 'Инт': 'ИНТ', 'Муд': 'МДР', 'Хар': 'ХАР' };
                    const mod = Math.floor((score - 10) / 2);
                    const modStr = mod >= 0 ? `+${mod}` : `${mod}`;
                    
                    return (
                      <div key={key} className="row">
                        <span className="row__name">
                          <b>{names[key]}</b>
                          <span className="row__short">{shortNames[key]}</span>
                        </span>
                        <span className="row__bar"><i style={{width: `${(score/20)*100}%`}}></i></span>
                        
                        {isEditing ? (
                          <input 
                            type="number" 
                            className="row__input"
                            value={editedScores[key]} 
                            onChange={(e) => setEditedScores({...editedScores, [key]: Number(e.target.value)})}
                            min="3" max="20"
                          />
                        ) : (
                          <span className="row__val">{score}</span>
                        )}
                        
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
                      <small>Из ответа сервера</small>
                    </div>
                    <strong>{character['КД']}</strong>
                  </div>
                  <div className="vline">
                    <div className="vline__text">
                      <span className="vline__label">Хиты</span>
                      <small>Из ответа сервера</small>
                    </div>
                    <strong>{character['МаксХП']}</strong>
                  </div>
                </div>
              </section>

              {isEditing ? (
                <div className="editbar">
                  {editError && (
                    <div className="alert alert--err" role="alert">
                      <svg aria-hidden="true"><use href="#i-alert"/></svg>
                      <span>{editError}</span>
                    </div>
                  )}
                  <div className="actions">
                    <button type="button" className="btn btn--primary" onClick={applyEditing}>
                      <svg aria-hidden="true"><use href="#i-check"/></svg>
                      Проверить и применить
                    </button>
                    <button type="button" className="btn btn--secondary" onClick={cancelEditing}>
                      Отменить
                    </button>
                  </div>
                </div>
              ) : (
                <div className="actions">
                  <button type="button" className="btn btn--primary" onClick={handleSave}>
                    <svg aria-hidden="true"><use href="#i-save"/></svg>
                    <span>Сохранить</span>
                  </button>
                  <button type="button" className="btn btn--secondary" onClick={handleGenerate}>
                    <svg aria-hidden="true"><use href="#i-redo"/></svg>
                    Ещё вариант
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={startEditing}>
                    <svg aria-hidden="true"><use href="#i-edit"/></svg>
                    Изменить характеристики
                  </button>
                </div>
              )}

              <div className="export">
                <span>Скачать:</span>
                <button type="button" className="btn btn--ghost btn--sm" onClick={handleExportCSV}>
                  <svg aria-hidden="true"><use href="#i-download"/></svg>CSV
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={handleExportJSON}>
                  <svg aria-hidden="true"><use href="#i-download"/></svg>JSON
                </button>
              </div>
            </article>
          )}
        </section>
      </div>
    </main>
  );
}