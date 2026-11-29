
import { useEffect, useState } from "react";
import { fetchCharacters } from "../api/charactersApi";

import {
  deleteCharacter,
  updateCharacter,
} from "../utils/storage";

function CharactersPage() {
  const [characters, setCharacters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editLevel, setEditLevel] = useState(1);

  const loadCharacters = async () => {
    setIsLoading(true);
    setError("");

    try {
      const data = await fetchCharacters();
      setCharacters(data);
    } catch (error) {
      console.error("Ошибка загрузки персонажей:", error);
      setError("Не удалось загрузить персонажей.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCharacters();
  }, []);

  const handleDelete = (id) => {
    const confirmed = window.confirm(
      "Ты действительно хочешь удалить персонажа?"
    );

    if (!confirmed) return;

    const updatedCharacters = deleteCharacter(id);
    setCharacters(updatedCharacters);
  };

  const handleEdit = (character) => {
    setEditingId(character.id);
    setEditName(character.name);
    setEditLevel(character.level);
  };

  const handleUpdate = (character) => {
    const trimmedName = editName.trim();
    const level = Number(editLevel);

    if (!trimmedName) {
      alert("Введите имя персонажа");
      return;
    }

    if (!Number.isInteger(level) || level < 1 || level > 20) {
      alert("Уровень должен быть от 1 до 20");
      return;
    }

    const updatedCharacter = {
      ...character,
      name: trimmedName,
      level,
    };

    const updatedCharacters = updateCharacter(updatedCharacter);

    setCharacters(updatedCharacters);
    setEditingId(null);
  };

  return (
    <main className="page">
      <section className="panel">
        <h2>Мои персонажи</h2>

        {isLoading ? (
          <p className="muted">Загружаем персонажей...</p>
        ) : error ? (
          <div>
            <p className="error-message">{error}</p>
            <button className="button" onClick={loadCharacters}>
              Повторить загрузку
            </button>
          </div>
        ) : characters.length === 0 ? (
          <p className="muted">
            Здесь пока нет сохранённых персонажей.
          </p>
        ) : (
          <div className="characters-list">
  {characters.map((character) => (
            <div className="character-card" key={character.id}>
              {editingId === character.id ? (
                <>
                  <div className="form-group">
                    <label htmlFor={`name-${character.id}`}>
                      Имя персонажа
                    </label>
                    <input
                      id={`name-${character.id}`}
                      value={editName}
                      onChange={(event) =>
                        setEditName(event.target.value)
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor={`level-${character.id}`}>
                      Уровень
                    </label>
                    <input
                      id={`level-${character.id}`}
                      type="number"
                      min="1"
                      max="20"
                      value={editLevel}
                      onChange={(event) =>
                        setEditLevel(event.target.value)
                      }
                    />
                  </div>

                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => handleUpdate(character)}
                  >
                    Сохранить изменения
                  </button>

                  <button
                    className="button"
                    type="button"
                    onClick={() => setEditingId(null)}
                  >
                    Отмена
                  </button>
                </>
              ) : (
                <>
                  <h3>{character.name}</h3>

                  <p className="muted">
                    {character.race} · {character.class}
                  </p>

                  <p>Уровень: {character.level}</p>

                  <div className="character-card-stats">
  <div>
    <span>СИЛ</span>
    <strong>{character.scores.str}</strong>
  </div>

  <div>
    <span>ЛОВ</span>
    <strong>{character.scores.dex}</strong>
  </div>

  <div>
    <span>ТЕЛ</span>
    <strong>{character.scores.con}</strong>
  </div>

  <div>
    <span>ИНТ</span>
    <strong>{character.scores.int}</strong>
  </div>

  <div>
    <span>МДР</span>
    <strong>{character.scores.wis}</strong>
  </div>

  <div>
    <span>ХАР</span>
    <strong>{character.scores.cha}</strong>
  </div>
</div>

<div className="character-card-defense">
  <span>Класс брони: <strong>{character.armorClass}</strong></span>
  <span>Здоровье: <strong>{character.hitPoints}</strong></span>
</div>

                  <button
                    className="button"
                    type="button"
                    onClick={() => handleEdit(character)}
                  >
                    Редактировать
                  </button>

                  <button
                    className="button"
                    type="button"
                    onClick={() => handleDelete(character.id)}
                  >
                    Удалить
                  </button>
                </>
              )}
            </div>
          ))}</div>
        )}
      </section>
    </main>
  );
}

export default CharactersPage;
