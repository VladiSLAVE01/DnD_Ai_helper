import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ComparisonGrid from '../components/CompareCards';
import { getToken } from '../utils/api';
import { getHeroById } from '../utils/heroes';
import { useApp } from '../context/context';

const LS_COMPARE = 'cg.compareIds';

function readStoredIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_COMPARE) || '[]');
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
}

export default function CompareSavedPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useApp();

  const stateIds = Array.isArray(location.state?.ids) ? location.state.ids.map(String) : null;
  const idsKey = (stateIds ?? readStoredIds()).join('|');

  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${idsKey}|${reloadKey}`;
  const [result, setResult] = useState({ key: '', heroes: [], failed: false });

  const loading = Boolean(idsKey) && result.key !== requestKey;
  const current = result.key === requestKey ? result : null;
  const heroes = current ? current.heroes : [];
  const failed = !loading && Boolean(idsKey) && Boolean(current?.failed);

  useEffect(() => {
    if (!idsKey) return undefined;
    let cancelled = false;
    const list = idsKey.split('|');
    Promise.all(
      list.map((id) =>
        getHeroById(id)
          .then((hero) => ({ hero }))
          .catch((error) => ({ error })),
      ),
    )
      .then((items) => {
        if (cancelled) return;
        const authError = items.find((item) => item.error && item.error.status === 401);
        if (authError && getToken()) {
          // Сессия истекла или токен отозван — возвращаем на вход
          logout();
          navigate('/auth', { replace: true });
          return;
        }
        const found = items.map((item) => item.hero).filter(Boolean);
        const hasFailure = items.some((item) => item.error && item.error.status !== 404);
        setResult({ key: requestKey, heroes: found, failed: found.length === 0 && hasFailure });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, heroes: [], failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [idsKey, requestKey, logout, navigate]);

  return (
    <main id="main" className="page" tabIndex={-1}>
      <div className="page__head">
        <Link className="link back-link" to="/characters">К моим персонажам</Link>
        <h1>Сравнение сохранённых персонажей</h1>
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

      {!loading && failed && (
        <section className="panel empty-library" aria-labelledby="compare-error-title">
          <svg className="state__die" aria-hidden="true"><use href="#i-d20" /></svg>
          <h2 id="compare-error-title">Не удалось загрузить персонажей</h2>
          <p>Сервер не ответил. Проверьте подключение и попробуйте ещё раз.</p>
          <button type="button" className="btn btn--secondary" onClick={() => setReloadKey((value) => value + 1)}>
            <svg aria-hidden="true"><use href="#i-redo" /></svg>
            Попробовать ещё раз
          </button>
        </section>
      )}

      {!loading && !failed && heroes.length === 0 && (
        <section className="panel empty-library" aria-labelledby="compare-empty-title">
          <svg className="state__die" aria-hidden="true"><use href="#i-d20" /></svg>
          <h2 id="compare-empty-title">Нет выбранных персонажей</h2>
          <p>Отметьте 2–3 персонажа в списке «Мои персонажи» и нажмите «Сравнить персонажей».</p>
          <Link className="btn btn--primary" to="/characters">К моим персонажам</Link>
        </section>
      )}

      {!loading && !failed && heroes.length > 0 && (
        <section className="comparison-results" aria-labelledby="comparison-heading">
          <h2 id="comparison-heading" className="sr-only">Результаты сравнения</h2>
          <ComparisonGrid
            heroes={heroes}
            renderAction={(hero) => (
              <Link className="btn btn--secondary" to={`/characters/${hero.id}`}>
                Открыть сохранённый лист
              </Link>
            )}
          />
        </section>
      )}
    </main>
  );
}
