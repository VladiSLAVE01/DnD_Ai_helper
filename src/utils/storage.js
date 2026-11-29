
const STORAGE_KEY = "cg.characters";

// Получить всех сохранённых персонажей
export function getCharacters() {
  const data = localStorage.getItem(STORAGE_KEY);

  return data ? JSON.parse(data) : [];
}

// Сохранить список персонажей
export function saveCharacters(characters) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(characters)
  );
}

// Добавить нового персонажа
export function addCharacter(character) {
  const characters = getCharacters();

  const updatedCharacters = [...characters, character];

  saveCharacters(updatedCharacters);

  return updatedCharacters;
}

// Удалить персонажа
export function deleteCharacter(id) {
  const characters = getCharacters();

  const updatedCharacters = characters.filter(
    (character) => character.id !== id
  );

  saveCharacters(updatedCharacters);

  return updatedCharacters;
}

// Обновить существующего персонажа
export function updateCharacter(updatedCharacter) {
  const characters = getCharacters();

  const updatedCharacters = characters.map((character) =>
    character.id === updatedCharacter.id
      ? updatedCharacter
      : character
  );

  saveCharacters(updatedCharacters);

  return updatedCharacters;
}