import { getCharacters } from "../utils/storage";

// Имитация задержки ответа сервера
const delay = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Получить персонажей
export async function fetchCharacters() {
  await delay(500);

  return getCharacters();
}