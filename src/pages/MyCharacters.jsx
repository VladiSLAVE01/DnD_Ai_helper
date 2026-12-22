import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CatalogSelect from '../components/CatalogSelect';
import { ABILITIES } from '../utils/catalog';
import { getToken } from '../utils/api';
import {
  deleteHero,
  formatHeroDate,
  heroDateKey,
  heroSubtitle,
  loadAllHeroes,
} from '../utils/heroes';
import { useApp } from '../context/context';

const LS_COMPARE = 'cg.compareIds';

function readCompareIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_COMPARE) || '[]');
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
}

function writeCompareIds(ids) {
  try {
    localStorage.setItem(LS_COMPARE, JSON.stringify(ids));
  } catch {
    // localStorage может быть недоступен в приватном режиме
  }
}

const EMPTY_FILTERS = { query: '', race: 'all', cls: 'all', date: '' };

export default function MyCharacters() {
  const { showToast, logout } = useApp();
  const navigate = useNavigate();

  const [heroes, setHeroes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serverError, setServerError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selected, setSelected] = useState(readCompareIds);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const dialogRef = useRef(null);

  const reload = () => {
    setLoading(true);
    setServerError(null);
    setReloadKey((value) => value + 1);
  };

  useEffect(() => {
    let cancelled = false;
    loadAllHeroes()
      .then(({ heroes: list, serverError: error }) => {
        if (cancelled) return;
        if (error && error.status === 401 && getToken()) {
          // Сессия истекла или токен отозван — возвращаем на вход
          logout();
          navigate('/auth', { replace: true });
          return;
        }
        setHeroes(list);
        setServerError(error && error.status !== 401 ? error : null);
        const ids = new Set(list.map((hero) => hero.id));
        setSelected((prev) => prev.filter((id) => ids.has(id)));
      })
      .catch((error) => {
        if (cancelled) return;
        setHeroes([]);
        setServerError(error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey, logout, navigate]);

  useEffect(() => {
    writeCompareIds(selected);
  }, [selected]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDelete) {
      if (!dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingDelete]);

  const raceOptions = useMemo(() => {
    const values = [...new Set(heroes.map((hero) => hero.race).filter(Boolean))];
    return [{ value: 'all', label: 'Все расы' }, ...values.map((value) => ({ value, label: value }))];
  }, [heroes]);

  const classOptions = useMemo(() => {
    const values = [...new Set(heroes.map((hero) => hero.className).filter(Boolean))];
    return [{ value: 'all', label: 'Все классы' }, ...values.map((value) => ({ value, label: value }))];
  }, [heroes]);

  const filtered = useMemo(() => {
    const query = filters.query.trim().toLowerCase();
    return heroes.filter((hero) => {
      if (query && !String(hero.name).toLowerCase().includes(query)) return false;
      if (filters.race !== 'all' && hero.race !== filters.race) return false;
      if (filters.cls !== 'all' && hero.className !== filters.cls) return false;
      if (filters.date && heroDateKey(hero.createdAt) !== filters.date) return false;
      return true;
    });
  }, [heroes, filters]);

  const filtersActive = Boolean(
    filters.query.trim() || filters.race !== 'all' || filters.cls !== 'all' || filters.date,
  );

  const selectedHeroes = useMemo(
    () => selected.map((id) => heroes.find((hero) => hero.id === id)).filter(Boolean),
    [selected, heroes],
  );

  const resetFilters = () => setFilters(EMPTY_FILTERS);

  const toggleSelect = (id, checked) => {
    setSelected((prev) => {
      if (checked) {
        if (prev.includes(id) || prev.length >= 3) return prev;
        return [...prev, id];
      }
      return prev.filter((item) => item !== id);
    });
  };

  const confirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteHero(pendingDelete);
      setHeroes((prev) => prev.filter((hero) => hero.id !== pendingDelete.id));
      setSelected((prev) => prev.filter((id) => id !== pendingDelete.id));
      showToast(`Персонаж «${pendingDelete.name}» удалён.`);
      setPendingDelete(null);
    } catch (error) {
      showToast(error?.message || 'Не удалось удалить персонажа. Попробуйте ещё раз.');
    } finally {
      setDeleting(false);
    }
  };

  const loadFailed = !loading && serverError && heroes.length === 0;

  return (
    <main id="main" className="page" tabIndex={-1}>
      <div className="page__head history-head">
        <div>
          <h1 tabIndex={-1}>Мои персонажи</h1>
        </div>
        {!loading && heroes.length > 0 && (
          <Link className="btn btn--primary" to="/">
            <svg aria-hidden="true"><use href="#i-d20" /></svg>
            Создать персонажа
          </Link>
        )}
      </div>

      {loading && (
        <section className="panel">
          <div className="state state--loading" aria-busy="true">
            <svg className="state__die is-rolling" aria-hidden="true"><use href="#i-d20" /></svg>
            <h2 className="state__title">Загружаем персонажей…</h2>
            <p className="state__text">Обычно это занимает пару секунд</p>
          </div>
        </section>
      )}

      {loadFailed && (
        <section className="panel">
          <div className="state state--error">
            <div className="alert alert--err" role="alert">
              <svg aria-hidden="true"><use href="#i-alert" /></svg>
              <div>
                <h2 className="alert__title">Не удалось загрузить персонажей</h2>
                <p>{serverError.message || 'Сервер не ответил. Проверьте подключение и попробуйте ещё раз.'}</p>
              </div>
            </div>
            <button type="button" className="btn btn--secondary" onClick={reload}>
              <svg aria-hidden="true"><use href="#i-redo" /></svg>
              Попробовать ещё раз
            </button>
          </div>
        </section>
      )}

      {!loading && !loadFailed && heroes.length === 0 && (
        <section className="panel empty-library" aria-labelledby="no-results-title">
          <svg className="state__die" aria-hidden="true"><use href="#i-d20" /></svg>
          <h2 id="no-results-title">Здесь будут ваши персонажи</h2>
          <p>Создайте персонажа и сохраните его, чтобы вернуться к нему позже.</p>
          <Link className="btn btn--primary" to="/">Создать персонажа</Link>
        </section>
      )}

      {!loading && heroes.length > 0 && (
        <>
          <section className="panel history-filters" aria-label="Поиск и фильтры">
            <div className="filter-grid">
              <div className="field history-search">
                <label htmlFor="history-search">Найти по имени</label>
                <div className="input">
                  <input
                    id="history-search"
                    type="search"
                    maxLength={60}
                    placeholder="Имя персонажа"
                    value={filters.query}
                    onChange={(event) => {
                      const value = event.target.value;
                      setFilters((prev) => ({ ...prev, query: value }));
                    }}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="history-race">Раса</label>
                <CatalogSelect
                  id="history-race"
                  value={filters.race}
                  options={raceOptions}
                  onChange={(value) => setFilters((prev) => ({ ...prev, race: value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="history-class">Класс</label>
                <CatalogSelect
                  id="history-class"
                  value={filters.cls}
                  options={classOptions}
                  onChange={(value) => setFilters((prev) => ({ ...prev, cls: value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="history-date">Дата сохранения</label>
                <div className="input">
                  <input
                    id="history-date"
                    type="date"
                    value={filters.date}
                    onChange={(event) => {
                      const value = event.target.value;
                      setFilters((prev) => ({ ...prev, date: value }));
                    }}
                  />
                </div>
              </div>
            </div>
            {filtersActive && (
              <button className="link" type="button" onClick={resetFilters}>
                Сбросить фильтры
              </button>
            )}
          </section>

          <div className="panel history-compare" role="group" aria-label="Выбор для сравнения">
            <div className="history-compare__summary" role="status">
              {selectedHeroes.length === 0 ? (
                <strong>Отметьте 2–3 персонажей</strong>
              ) : (
                <>
                  <strong>Выбрано {selectedHeroes.length} из 3</strong>
                  <p>{selectedHeroes.map((hero) => hero.name).join(', ')}</p>
                </>
              )}
            </div>
            <div className="history-compare__actions">
              {selectedHeroes.length > 0 && (
                <button className="link" type="button" onClick={() => setSelected([])}>
                  Сбросить выбор
                </button>
              )}
              {selectedHeroes.length >= 2 ? (
                <Link
                  className="btn btn--secondary"
                  to="/compare/saved"
                  state={{ ids: selectedHeroes.map((hero) => hero.id) }}
                >
                  Сравнить персонажей
                </Link>
              ) : (
                <button className="btn btn--secondary" type="button" disabled>
                  Сравнить персонажей
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <section className="panel empty-library" aria-labelledby="no-results-title">
              <svg className="state__die" aria-hidden="true"><use href="#i-d20" /></svg>
              <h2 id="no-results-title">Персонажи не найдены</h2>
              <p>Выберите другие фильтры или сбросьте их.</p>
              <button className="btn btn--secondary" type="button" onClick={resetFilters}>
                Показать всех
              </button>
            </section>
          ) : (
            <section className="history-results" aria-labelledby="history-heading">
              <h2 className="panel__title" id="history-heading">Сохранённые листы</h2>
              <p className="history-results__count" role="status">
                {filtersActive ? `Найдено ${filtered.length} из ${heroes.length}` : `Всего ${heroes.length}`}
              </p>
              <ul className="history-grid" role="list">
                {filtered.map((hero) => {
                  const isSelected = selected.includes(hero.id);
                  const limitReached = !isSelected && selected.length >= 3;
                  return (
                    <li key={hero.id} className={`panel history-card${isSelected ? ' is-selected' : ''}`}>
                      <div className="history-card__head">
                        <div className="history-card__title">
                          <h3>
                            <Link className="item-link" to={`/characters/${hero.id}`}>
                              {hero.name}
                            </Link>
                          </h3>
                          <label className="history-card__select">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={limitReached}
                              aria-label={`Сравнить персонажа ${hero.name}`}
                              onChange={(event) => toggleSelect(hero.id, event.target.checked)}
                            />
                            Сравнить
                          </label>
                        </div>
                        <p>{heroSubtitle(hero)}</p>
                      </div>
                      <dl className="history-vitals">
                        <div>
                          <dt>Класс доспеха</dt>
                          <dd>{hero.ac}</dd>
                        </div>
                        <div>
                          <dt>Хиты</dt>
                          <dd>{hero.hp}</dd>
                        </div>
                      </dl>
                      <dl className="history-abilities" aria-label="Характеристики">
                        {ABILITIES.map((ab) => (
                          <div key={ab.key}>
                            <dt>
                              <span className="sr-only">{ab.name}</span>
                              <abbr aria-hidden="true" title={ab.name}>{ab.short}</abbr>
                            </dt>
                            <dd>{hero.scores[ab.key]}</dd>
                          </div>
                        ))}
                      </dl>
                      <footer className="history-card__foot">
                        <time dateTime={hero.createdAt || undefined}>{formatHeroDate(hero.createdAt)}</time>
                        <button
                          type="button"
                          className="link history-remove"
                          aria-label={`Удалить персонажа ${hero.name}`}
                          onClick={() => setPendingDelete(hero)}
                        >
                          Удалить
                        </button>
                      </footer>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      <dialog
        ref={dialogRef}
        className="panel remove-dialog"
        aria-labelledby="remove-title"
        aria-describedby="remove-description"
        onCancel={(event) => {
          event.preventDefault();
          if (!deleting) setPendingDelete(null);
        }}
      >
        {pendingDelete && (
          <>
            <h2 id="remove-title">Удалить персонажа?</h2>
            <p id="remove-description">«{pendingDelete.name}» исчезнет из вашего списка.</p>
            <div className="actions">
              <button
                className="btn btn--secondary"
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                Отменить
              </button>
              <button className="btn btn--danger" type="button" disabled={deleting} onClick={confirmDelete}>
                {deleting ? 'Удаляем…' : 'Удалить'}
              </button>
            </div>
          </>
        )}
      </dialog>
    </main>
  );
}
