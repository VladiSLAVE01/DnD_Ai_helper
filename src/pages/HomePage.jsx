import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CatalogSelect from '../components/CatalogSelect';
import { AbilitiesBlock, VitalsBlock } from '../components/HeroBlocks';
import PrintSheet from '../components/PrintSheet';
import { ABILITIES } from '../utils/catalog';
import { validate } from '../utils/rules';
import { api } from '../utils/api';
import {
  FALLBACK_CLASSES,
  FALLBACK_RACES,
  applyScores,
  catalogClassId,
  catalogRaceId,
  downloadHeroCSV,
  downloadHeroJSON,
  fromServerHero,
  heroSubtitle,
  racialBonuses,
} from '../utils/heroes';
import { findClass, findRace } from '../utils/rules';
import { useApp } from '../context/context';

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function raceDescription(value) {
  if (value === 'random') {
    return {
      name: 'Случайная раса',
      text: 'Раса выпадет при генерации, её бонусы применятся автоматически.',
    };
  }
  const local = findRace(catalogRaceId(value));
  const bonus = racialBonuses(value);
  const bonusKeys = Object.keys(bonus).filter((key) => bonus[key]);
  const tags = bonusKeys.length === 6
    ? ['+1 ко всем']
    : ABILITIES.filter((ab) => bonus[ab.key]).map((ab) => `+${bonus[ab.key]} ${ab.short}`);
  return {
    name: value,
    text: local ? local.text : 'Выбранная раса из базы данных генератора.',
    tags,
  };
}

function classDescription(value) {
  if (value === 'random') {
    return {
      name: 'Случайный класс',
      text: 'Класс выпадет при генерации, характеристики подстроятся под него.',
    };
  }
  const local = findClass(catalogClassId(value));
  const tags = [];
  if (local) {
    tags.push(`Кость хитов d${local.hitDie}`);
    tags.push(`Главное: ${local.priority.slice(0, 2).map((key) => ABILITIES.find((ab) => ab.key === key).short).join(', ')}`);
  }
  return {
    name: value,
    text: local ? local.text : 'Выбранный класс из базы данных генератора.',
    tags,
  };
}

export default function HomePage() {
  const navigate = useNavigate();
  const { showToast, logout } = useApp();

  const [races, setRaces] = useState(FALLBACK_RACES);
  const [classes, setClasses] = useState(FALLBACK_CLASSES);
  const [race, setRace] = useState('random');
  const [cls, setCls] = useState('random');

  const [character, setCharacter] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editedScores, setEditedScores] = useState({});
  const [invalidKeys, setInvalidKeys] = useState([]);
  const [editError, setEditError] = useState('');

  const resultRef = useRef(null);
  const headingRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    api
      .available()
      .then((data) => {
        if (cancelled) return;
        const nextRaces = Array.isArray(data?.races) && data.races.length ? data.races : FALLBACK_RACES;
        const nextClasses = Array.isArray(data?.classes) && data.classes.length ? data.classes : FALLBACK_CLASSES;
        setRaces(nextRaces);
        setClasses(nextClasses);
        setRace((prev) => (prev === 'random' || nextRaces.includes(prev) ? prev : 'random'));
        setCls((prev) => (prev === 'random' || nextClasses.includes(prev) ? prev : 'random'));
      })
      .catch(() => {
        // Если справочник с сервера недоступен, остаются встроенные списки
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const characterId = character?.id;
  useEffect(() => {
    if (!characterId) return;
    if (headingRef.current) headingRef.current.focus({ preventScroll: true });
    if (resultRef.current && window.matchMedia('(max-width: 760px)').matches) {
      resultRef.current.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [characterId]);

  const raceOptions = [
    { value: 'random', label: 'Случайно' },
    ...races.map((name) => ({ value: name, label: name })),
  ];
  const classOptions = [
    { value: 'random', label: 'Случайно' },
    ...classes.map((name) => ({ value: name, label: name })),
  ];

  const raceDesc = raceDescription(race);
  const classDesc = classDescription(cls);

  const rollParam = (kind) => {
    const list = kind === 'race' ? races : classes;
    if (!list.length) return;
    const current = kind === 'race' ? race : cls;
    let next = pickRandom(list);
    if (list.length > 1) {
      let guard = 0;
      while (next === current && guard < 12) {
        next = pickRandom(list);
        guard += 1;
      }
    }
    if (kind === 'race') setRace(next);
    else setCls(next);
  };

  const handleGenerate = async (event) => {
    if (event) event.preventDefault();
    if (isLoading) return;
    setError(null);
    setCharacter(null);
    setSaved(false);
    setIsEditing(false);
    setInvalidKeys([]);
    setEditError('');
    setIsLoading(true);

    const finalRace = race === 'random' ? pickRandom(races) : race;
    const finalClass = cls === 'random' ? pickRandom(classes) : cls;

    try {
      const raw = await api.generate(finalRace, finalClass);
      const hero = fromServerHero(raw);
      setCharacter(hero);
    } catch (err) {
      if (err && err.status === 401) {
        logout();
        navigate('/auth', { replace: true });
        return;
      }
      setError(err?.message || 'Сервер генерации не ответил. Проверьте подключение и попробуйте ещё раз.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = () => {
    if (!character || saved) return;
    setSaved(true);
    showToast(`Персонаж сохранён в «Мои персонажи». ID ${character.id}`);
  };

  const startEditing = () => {
    if (!character) return;
    const next = {};
    ABILITIES.forEach(({ key }) => {
      next[key] = String(character.scores[key]);
    });
    setEditedScores(next);
    setInvalidKeys([]);
    setEditError('');
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setInvalidKeys([]);
    setEditError('');
  };

  const applyEditing = () => {
    if (!character) return;
    const numeric = {};
    ABILITIES.forEach(({ key }) => {
      const raw = editedScores[key];
      numeric[key] = raw === '' || raw === undefined || raw === null ? NaN : Number(raw);
    });
    const check = validate(numeric);
    if (!check.valid) {
      setInvalidKeys(check.errors.map((item) => item.key));
      setEditError(check.errors.map((item) => item.message).join(' '));
      const first = check.errors[0]?.key;
      if (first) document.getElementById(`generator-score-${first}`)?.focus();
      return;
    }

    const changed = ABILITIES.some(({ key }) => numeric[key] !== character.scores[key]);
    if (!changed) {
      setIsEditing(false);
      setInvalidKeys([]);
      setEditError('');
      showToast('Значения не изменились.');
      return;
    }

    const result = applyScores(character, numeric);
    if (result.error) {
      setEditError(result.error);
      return;
    }
    setCharacter(result.hero);
    setIsEditing(false);
    setInvalidKeys([]);
    setEditError('');
    showToast('Изменения прошли проверку правил. КД и хиты пересчитаны.');
  };

  const handleExport = (kind) => {
    if (!character) return;
    if (kind === 'csv') {
      downloadHeroCSV(character);
      showToast('Файл CSV скачан.');
    } else {
      downloadHeroJSON(character);
      showToast('Файл JSON скачан.');
    }
  };

  const previewScores = {};
  ABILITIES.forEach(({ key }) => {
    const raw = editedScores[key];
    const num = raw === '' || raw === undefined || raw === null ? NaN : Number(raw);
    previewScores[key] = Number.isFinite(num) ? num : character?.scores[key] ?? 10;
  });

  return (
    <main id="main" className="page" tabIndex={-1}>
      <div className="page__head">
        <h1>Создание персонажа</h1>
        <p>
          Выберите расу и класс или оставьте «Случайно». Генератор подберёт характеристики, а проверка правил D&amp;D 5e посчитает модификаторы, класс доспеха и хиты.
        </p>
      </div>

      <div className="layout">
        <form className="panel params" aria-labelledby="params-title" onSubmit={handleGenerate} noValidate>
          <h2 className="panel__title" id="params-title">Параметры</h2>

          <div className="field">
            <div className="field__top">
              <label htmlFor="generator-race">Раса</label>
              <button type="button" className="link" onClick={() => rollParam('race')}>
                Выбрать случайно<span className="sr-only"> расу</span>
              </button>
            </div>
            <CatalogSelect
              id="generator-race"
              value={race}
              options={raceOptions}
              onChange={setRace}
              describedBy="generator-race-description"
            />
            <div className="desc" id="generator-race-description">
              <p className="desc__name">{raceDesc.name}</p>
              <p className="desc__text">{raceDesc.text}</p>
              {raceDesc.tags && raceDesc.tags.length > 0 && (
                <p className="desc__tags">
                  {raceDesc.tags.map((tag) => (
                    <span className="tag" key={tag}>{tag}</span>
                  ))}
                </p>
              )}
            </div>
          </div>

          <div className="field">
            <div className="field__top">
              <label htmlFor="generator-class">Класс</label>
              <button type="button" className="link" onClick={() => rollParam('class')}>
                Выбрать случайно<span className="sr-only"> класс</span>
              </button>
            </div>
            <CatalogSelect
              id="generator-class"
              value={cls}
              options={classOptions}
              onChange={setCls}
              describedBy="generator-class-description"
            />
            <div className="desc" id="generator-class-description">
              <p className="desc__name">{classDesc.name}</p>
              <p className="desc__text">{classDesc.text}</p>
              {classDesc.tags && classDesc.tags.length > 0 && (
                <p className="desc__tags">
                  {classDesc.tags.map((tag) => (
                    <span className="tag tag--plain" key={tag}>{tag}</span>
                  ))}
                </p>
              )}
            </div>
          </div>

          <button
            className="btn btn--roll"
            type="submit"
            disabled={isLoading}
            aria-busy={isLoading}
          >
            <span className="btn__die" aria-hidden="true">
              <svg aria-hidden="true"><use href="#i-d20" /></svg>
            </span>
            <span>{isLoading ? 'Генерируем…' : 'Сгенерировать персонажа'}</span>
          </button>
          <p className="hint">Займёт пару секунд. Генерировать можно сколько угодно раз.</p>
        </form>

        <section
          className="panel result"
          ref={resultRef}
          aria-labelledby="result-heading"
          aria-busy={isLoading}
        >
          {isLoading && (
            <div className="state state--loading">
              <svg className="state__die is-rolling" aria-hidden="true"><use href="#i-d20" /></svg>
              <h2 id="result-heading" className="state__title">Бросаем кости…</h2>
              <p className="state__text">Обычно это занимает пару секунд</p>
            </div>
          )}

          {!isLoading && error && (
            <div className="state state--error">
              <div className="alert alert--err" role="alert">
                <svg aria-hidden="true"><use href="#i-alert" /></svg>
                <div>
                  <h2 id="result-heading" className="alert__title">Не удалось создать персонажа</h2>
                  <p>{error}</p>
                </div>
              </div>
              <button type="button" className="btn btn--secondary" onClick={handleGenerate}>
                <svg aria-hidden="true"><use href="#i-redo" /></svg>
                Попробовать ещё раз
              </button>
            </div>
          )}

          {!isLoading && !error && !character && (
            <div className="state state--empty">
              <svg className="state__die" aria-hidden="true"><use href="#i-d20" /></svg>
              <h2 id="result-heading" className="state__title">Здесь появится ваш персонаж</h2>
              <ol className="steps">
                <li>Выберите расу и класс или оставьте «Случайно».</li>
                <li>Нажмите «Сгенерировать персонажа».</li>
                <li>Сохраните понравившийся вариант или создайте ещё один.</li>
              </ol>
            </div>
          )}

          {!isLoading && !error && character && (
            <article className="sheet is-new">
              <header className="sheet__head">
                <div className="sheet__who">
                  <h2 className="sheet__name" id="result-heading" tabIndex={-1} ref={headingRef}>
                    {character.name}
                  </h2>
                  <p className="sheet__sub">{heroSubtitle(character)}</p>
                </div>
              </header>

              <div className="alert alert--ok">
                <svg aria-hidden="true"><use href="#i-check" /></svg>
                <span>
                  {character.edited
                    ? 'Изменённые характеристики прошли проверку правил D&D 5e'
                    : 'Персонаж прошёл проверку правил D&D 5e'}
                </span>
              </div>

              <form className="sheet__form" onSubmit={(event) => event.preventDefault()} noValidate>
                <AbilitiesBlock
                  hero={character}
                  editing={isEditing}
                  editedScores={editedScores}
                  onChange={(key, value) => {
                    setEditedScores((prev) => ({ ...prev, [key]: value }));
                    setInvalidKeys((prev) => prev.filter((item) => item !== key));
                  }}
                  invalidKeys={invalidKeys}
                  idPrefix="generator"
                />
                <VitalsBlock
                  hero={character}
                  editing={isEditing}
                  scores={previewScores}
                  idPrefix="generator"
                />

                {isEditing ? (
                  <div className="editbar">
                    {editError && (
                      <div className="alert alert--err" role="alert">
                        <svg aria-hidden="true"><use href="#i-alert" /></svg>
                        <span>{editError}</span>
                      </div>
                    )}
                    <div className="actions">
                      <button type="button" className="btn btn--primary" onClick={applyEditing}>
                        <svg aria-hidden="true"><use href="#i-check" /></svg>
                        Проверить и применить
                      </button>
                      <button type="button" className="btn btn--secondary" onClick={cancelEditing}>
                        Отменить
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="actions">
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={handleSave}
                      disabled={saved}
                    >
                      <svg aria-hidden="true"><use href={saved ? '#i-check' : '#i-save'} /></svg>
                      {saved ? 'Сохранён' : 'Сохранить'}
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={handleGenerate}
                      disabled={isLoading}
                    >
                      <svg aria-hidden="true"><use href="#i-redo" /></svg>
                      Ещё вариант
                    </button>
                    <button type="button" className="btn btn--ghost" onClick={startEditing}>
                      <svg aria-hidden="true"><use href="#i-edit" /></svg>
                      Изменить характеристики
                    </button>
                  </div>
                )}

                <div className="sheet__delivery">
                  <div className="export">
                    <span>Скачать:</span>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleExport('csv')}>
                      <svg aria-hidden="true"><use href="#i-download" /></svg>CSV
                    </button>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleExport('json')}>
                      <svg aria-hidden="true"><use href="#i-download" /></svg>JSON
                    </button>
                  </div>
                  <button type="button" className="btn btn--secondary btn--sm" onClick={() => window.print()}>
                    <svg aria-hidden="true"><use href="#i-print" /></svg>Печать
                  </button>
                </div>
              </form>
            </article>
          )}
        </section>
      </div>

      <div className="generator-extra">
        <Link className="link" to="/compare">Сравнить варианты</Link>
      </div>

      {character && <PrintSheet hero={character} />}
    </main>
  );
}
