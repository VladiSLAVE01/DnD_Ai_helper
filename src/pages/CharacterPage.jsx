import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AbilitiesBlock, VitalsBlock } from '../components/HeroBlocks';
import PrintSheet from '../components/PrintSheet';
import { ABILITIES } from '../utils/catalog';
import { validate } from '../utils/rules';
import { getToken } from '../utils/api';
import {
  applyScores,
  downloadHeroCSV,
  downloadHeroJSON,
  getHeroById,
  heroSubtitle,
} from '../utils/heroes';
import { useApp } from '../context/context';

const EMPTY_EDIT = { key: '', active: false, scores: {}, invalid: [], error: '' };

export default function CharacterPage() {
  const { id } = useParams();
  const { showToast, logout } = useApp();
  const navigate = useNavigate();

  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${id}|${reloadKey}`;
  const [loaded, setLoaded] = useState({ key: '', hero: null, notFound: false, error: '', needsAuth: false });

  const loading = loaded.key !== requestKey;
  const hero = loading ? null : loaded.hero;
  const notFound = !loading && loaded.notFound;
  const needsAuth = !loading && Boolean(loaded.needsAuth);
  const loadError = loading ? '' : loaded.error;

  const [edit, setEdit] = useState(EMPTY_EDIT);
  const isEditing = edit.active && edit.key === requestKey;
  const editedScores = isEditing ? edit.scores : {};
  const invalidKeys = isEditing ? edit.invalid : [];
  const editError = isEditing ? edit.error : '';

  useEffect(() => {
    let cancelled = false;
    getHeroById(id)
      .then((found) => {
        if (cancelled) return;
        if (!found) setLoaded({ key: requestKey, hero: null, notFound: true, error: '' });
        else setLoaded({ key: requestKey, hero: found, notFound: false, error: '' });
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.status === 404) {
          setLoaded({ key: requestKey, hero: null, notFound: true, error: '' });
        } else if (error?.status === 401) {
          if (getToken()) {
            // Сессия истекла или токен отозван — возвращаем на вход
            logout();
            navigate('/auth', { replace: true });
            return;
          }
          setLoaded({
            key: requestKey,
            hero: null,
            notFound: false,
            needsAuth: true,
            error: 'Нужно войти в аккаунт, чтобы открыть сохранённого персонажа.',
          });
        } else {
          setLoaded({
            key: requestKey,
            hero: null,
            notFound: false,
            error: error?.message || 'Сервер не ответил. Проверьте подключение и попробуйте ещё раз.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id, requestKey, logout, navigate]);

  const startEditing = () => {
    if (!hero) return;
    const next = {};
    ABILITIES.forEach(({ key }) => {
      next[key] = String(hero.scores[key]);
    });
    setEdit({ key: requestKey, active: true, scores: next, invalid: [], error: '' });
  };

  const cancelEditing = () => {
    setEdit({ ...EMPTY_EDIT, key: requestKey });
  };

  const applyEditing = () => {
    if (!hero) return;
    const numeric = {};
    ABILITIES.forEach(({ key }) => {
      const raw = editedScores[key];
      numeric[key] = raw === '' || raw === undefined || raw === null ? NaN : Number(raw);
    });
    const check = validate(numeric);
    if (!check.valid) {
      setEdit((prev) => ({
        ...prev,
        key: requestKey,
        invalid: check.errors.map((item) => item.key),
        error: check.errors.map((item) => item.message).join(' '),
      }));
      const first = check.errors[0]?.key;
      if (first) document.getElementById(`saved-score-${first}`)?.focus();
      return;
    }

    const changed = ABILITIES.some(({ key }) => numeric[key] !== hero.scores[key]);
    if (!changed) {
      cancelEditing();
      showToast('Значения не изменились.');
      return;
    }

    const result = applyScores(hero, numeric);
    if (result.error) {
      setEdit((prev) => ({ ...prev, key: requestKey, error: result.error }));
      return;
    }
    setLoaded((prev) => ({ ...prev, hero: result.hero }));
    cancelEditing();
    showToast('Изменения прошли проверку правил. КД и хиты пересчитаны.');
  };

  const handleExport = (kind) => {
    if (!hero) return;
    if (kind === 'csv') {
      downloadHeroCSV(hero);
      showToast('Файл CSV скачан.');
    } else {
      downloadHeroJSON(hero);
      showToast('Файл JSON скачан.');
    }
  };

  const previewScores = {};
  ABILITIES.forEach(({ key }) => {
    const raw = editedScores[key];
    const num = raw === '' || raw === undefined || raw === null ? NaN : Number(raw);
    previewScores[key] = Number.isFinite(num) ? num : (hero?.scores[key] ?? 10);
  });

  const chip = hero ? String(hero.id).toUpperCase().slice(0, 8) : '';
  const failed = !loading && (notFound || loadError);

  return (
    <main id="main" className="page detail" tabIndex={-1}>
      <div className="page__head">
        <Link className="link back-link" to="/characters">К списку персонажей</Link>
        <h1>Лист персонажа</h1>
      </div>

      {loading && (
        <section className="panel">
          <div className="state state--loading" aria-busy="true">
            <svg className="state__die is-rolling" aria-hidden="true"><use href="#i-d20" /></svg>
            <h2 className="state__title">Открываем лист персонажа…</h2>
            <p className="state__text">Обычно это занимает пару секунд</p>
          </div>
        </section>
      )}

      {failed && (
        <section className="panel empty-library" aria-labelledby="character-missing-title">
          <svg className="state__die" aria-hidden="true"><use href="#i-d20" /></svg>
          <h2 id="character-missing-title">
            {notFound ? 'Персонаж не найден' : 'Не удалось загрузить персонажа'}
          </h2>
          <p>{notFound ? 'Возможно, его уже удалили или ссылка устарела.' : loadError}</p>
          {notFound ? (
            <Link className="btn btn--primary" to="/characters">К моим персонажам</Link>
          ) : needsAuth ? (
            <Link className="btn btn--primary" to="/auth">Войти</Link>
          ) : (
            <button type="button" className="btn btn--secondary" onClick={() => setReloadKey((value) => value + 1)}>
              <svg aria-hidden="true"><use href="#i-redo" /></svg>
              Попробовать ещё раз
            </button>
          )}
        </section>
      )}

      {!loading && hero && (
        <section className="panel detail-sheet" aria-labelledby="saved-character-heading">
          <article className="sheet">
            <header className="sheet__head">
              <div className="sheet__who">
                <h2 className="sheet__name" id="saved-character-heading" tabIndex={-1}>{hero.name}</h2>
                <p className="sheet__sub">{heroSubtitle(hero)}</p>
              </div>
              <span className="idchip" title={hero.id}>ID {chip}</span>
            </header>

            <div className="alert alert--ok">
              <svg aria-hidden="true"><use href="#i-check" /></svg>
              <span>
                {hero.edited
                  ? 'Изменённые характеристики прошли проверку правил D&D 5e'
                  : 'Персонаж прошёл проверку правил D&D 5e'}
              </span>
            </div>

            <form className="sheet__form" onSubmit={(event) => event.preventDefault()} noValidate>
              <AbilitiesBlock
                hero={hero}
                editing={isEditing}
                editedScores={editedScores}
                onChange={(key, value) => {
                  setEdit((prev) => ({
                    ...prev,
                    key: requestKey,
                    scores: { ...prev.scores, [key]: value },
                    invalid: prev.invalid.filter((item) => item !== key),
                  }));
                }}
                invalidKeys={invalidKeys}
                idPrefix="saved"
              />
              <VitalsBlock hero={hero} editing={isEditing} scores={previewScores} idPrefix="saved" />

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
                  <button type="button" className="btn btn--primary" disabled>
                    <svg aria-hidden="true"><use href="#i-check" /></svg>
                    Сохранён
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
        </section>
      )}

      {hero && <PrintSheet hero={hero} />}
    </main>
  );
}
