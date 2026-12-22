import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import CatalogSelect from '../components/CatalogSelect';
import ComparisonGrid from '../components/CompareCards';
import { api } from '../utils/api';
import { findClass, findRace } from '../utils/rules';
import {
  FALLBACK_CLASSES,
  FALLBACK_RACES,
  catalogClassId,
  catalogRaceId,
  fromBatchHero,
  saveLocalHero,
} from '../utils/heroes';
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
  return {
    name: value,
    text: local ? local.text : 'Выбранная раса из базы данных генератора.',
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
  return {
    name: value,
    text: local ? local.text : 'Выбранный класс из базы данных генератора.',
  };
}

const COUNT_OPTIONS = [
  { value: '2', label: '2 варианта' },
  { value: '3', label: '3 варианта' },
];

export default function ComparePage() {
  const { showToast } = useApp();

  const [races, setRaces] = useState(FALLBACK_RACES);
  const [classes, setClasses] = useState(FALLBACK_CLASSES);
  const [race, setRace] = useState('random');
  const [cls, setCls] = useState('random');
  const [count, setCount] = useState('2');

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedIds, setSavedIds] = useState([]);
  const [status, setStatus] = useState('');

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

  const generate = async () => {
    if (loading) return;
    setError('');
    setStatus('');
    setLoading(true);

    const total = count === '3' ? 3 : 2;
    const items = Array.from({ length: total }, () => ({
      race: race === 'random' ? pickRandom(races) : race,
      className: cls === 'random' ? pickRandom(classes) : cls,
    }));

    try {
      const data = await api.generateBatch(items);
      // Сервер при ошибке по одному герою кладёт в heroes объект {error, race, class_name}
      const list = (Array.isArray(data?.heroes) ? data.heroes : []).filter(
        (raw) => raw && !raw.error && raw['Раса'] && raw['Класс'],
      );
      if (!list.length) throw new Error('Сервер не вернул варианты персонажей. Попробуйте ещё раз.');
      setResults(list.map((raw, index) => fromBatchHero(raw, index)));
      setSavedIds([]);
      setStatus('Варианты готовы.');
    } catch (err) {
      setResults([]);
      setError(err?.message || 'Сервер генерации не ответил. Проверьте подключение и попробуйте ещё раз.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    generate();
  };

  const handleSave = (hero) => {
    if (savedIds.includes(hero.id)) return;
    try {
      const saved = saveLocalHero(hero);
      setSavedIds((prev) => [...prev, hero.id]);
      showToast(`Персонаж «${saved.name}» сохранён в «Мои персонажи».`);
    } catch {
      showToast('Не удалось сохранить персонажа: браузер запретил доступ к локальному хранилищу.');
    }
  };

  return (
    <main id="main" className="page" tabIndex={-1}>
      <div className="page__head">
        <Link className="link back-link" to="/">К генератору</Link>
        <h1>Сравнение вариантов</h1>
        <p>Создайте два или три персонажа за раз. Наибольшие характеристики будут выделены.</p>
      </div>

      <form className="panel compare-form" onSubmit={handleSubmit} noValidate>
        <div className="compare-form__fields">
          <div className="field">
            <div className="field__top">
              <label htmlFor="compare-race">Раса</label>
              <button type="button" className="link" onClick={() => rollParam('race')}>
                Выбрать случайно<span className="sr-only"> расу</span>
              </button>
            </div>
            <CatalogSelect
              id="compare-race"
              value={race}
              options={raceOptions}
              onChange={setRace}
              describedBy="compare-race-description"
            />
            <div className="desc" id="compare-race-description">
              <p className="desc__name">{raceDesc.name}</p>
              <p className="desc__text">{raceDesc.text}</p>
            </div>
          </div>

          <div className="field">
            <div className="field__top">
              <label htmlFor="compare-class">Класс</label>
              <button type="button" className="link" onClick={() => rollParam('class')}>
                Выбрать случайно<span className="sr-only"> класс</span>
              </button>
            </div>
            <CatalogSelect
              id="compare-class"
              value={cls}
              options={classOptions}
              onChange={setCls}
              describedBy="compare-class-description"
            />
            <div className="desc" id="compare-class-description">
              <p className="desc__name">{classDesc.name}</p>
              <p className="desc__text">{classDesc.text}</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="variant-count">Количество вариантов</label>
            <CatalogSelect
              id="variant-count"
              value={count}
              options={COUNT_OPTIONS}
              onChange={setCount}
            />
          </div>
        </div>

        <button className="btn btn--primary" type="submit" disabled={loading} aria-busy={loading}>
          {loading && <svg className="btn__spin" aria-hidden="true"><use href="#i-d20" /></svg>}
          <span>{loading ? 'Генерируем…' : 'Сгенерировать варианты'}</span>
        </button>
      </form>

      {error && (
        <div className="alert alert--err" role="alert">
          <svg aria-hidden="true"><use href="#i-alert" /></svg>
          <div>
            <h2 className="alert__title">Не удалось создать варианты</h2>
            <p>{error}</p>
          </div>
        </div>
      )}

      {loading && (
        <section className="panel" aria-busy="true">
          <div className="state state--loading">
            <svg className="state__die is-rolling" aria-hidden="true"><use href="#i-d20" /></svg>
            <h2 className="state__title">Бросаем кости…</h2>
            <p className="state__text">Обычно это занимает пару секунд</p>
          </div>
        </section>
      )}

      {!loading && results.length > 0 && (
        <section className="comparison-results" aria-labelledby="comparison-heading">
          <h2 id="comparison-heading">Результаты сравнения</h2>
          <ComparisonGrid
            heroes={results}
            renderAction={(hero) => {
              const saved = savedIds.includes(hero.id);
              return (
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={saved}
                  onClick={() => handleSave(hero)}
                >
                  <svg aria-hidden="true"><use href={saved ? '#i-check' : '#i-save'} /></svg>
                  {saved ? 'Сохранён' : 'Сохранить'}
                </button>
              );
            }}
          />
        </section>
      )}

      <p className="sr-only" role="status">{status}</p>
    </main>
  );
}
