import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';

export default function MyCharacters() {
  const [characters, setCharacters] = useState([]);

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('cg.characters') || '[]');
    setCharacters(saved);
  }, []);

  const handleDelete = (id) => {
    const updated = characters.filter(c => c.id !== id);
    setCharacters(updated);
    localStorage.setItem('cg.characters', JSON.stringify(updated));
  };

  return (
    <main className="page">
      <div className="page__head">
        <h1>Мои персонажи</h1>
        <p>Здесь хранятся все ваши сгенерированные герои. Вы можете скачать их или удалить.</p>
      </div>

      <div className="layout" style={{ gridTemplateColumns: '1fr', maxWidth: '800px', margin: '0 auto' }}>
        {characters.length === 0 ? (
          <div className="panel" style={{ textAlign: 'center', padding: '40px' }}>
            <p style={{ fontSize: '18px', marginBottom: '20px' }}>Вы ещё не сохранили ни одного персонажа.</p>
            <Link to="/" className="btn btn--primary">Создать первого</Link>
          </div>
        ) : (
          characters.map((char, index) => (
            <div key={index} className="panel" style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', marginBottom: '4px' }}>
                  {char['Раса']} {char['Класс']}
                </h3>
                <p style={{ color: 'var(--muted)', fontSize: '14px' }}>
                  Сил: {char['Сил']} | Лов: {char['Лов']} | Тел: {char['Тел']} | Инт: {char['Инт']} | Муд: {char['Муд']} | Хар: {char['Хар']}
                </p>
                <p style={{ marginTop: '4px' }}>
                  <strong>КД:</strong> {char['КД']} &nbsp;|&nbsp; <strong>ХП:</strong> {char['МаксХП']}
                </p>
              </div>
              
              <div className="actions" style={{ margin: 0 }}>
                <button 
                  className="btn btn--ghost btn--sm" 
                  onClick={() => handleDelete(char.id)}
                  title="Удалить"
                >
                  Удалить
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </main>
  );
}