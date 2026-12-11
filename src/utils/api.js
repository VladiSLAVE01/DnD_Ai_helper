const API_URL = 'http://localhost:8000';

// Получить токен из localStorage
export const getToken = () => localStorage.getItem('cg.token');

// Сохранить токен
export const setToken = (token) => localStorage.setItem('cg.token', token);

// Удалить токен (выход)
export const removeToken = () => localStorage.removeItem('cg.token');

// Обертка для fetch с токеном
const fetchWithAuth = async (url, options = {}) => {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${url}`, { ...options, headers });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Ошибка запроса');
  }
  return response.json();
};

// API методы
export const api = {
  // Регистрация
  register: async (email, password) => {
    return fetchWithAuth('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  // Подтверждение почты (получение токена)
  verifyEmail: async (email, code) => {
    const data = await fetchWithAuth('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
    setToken(data.access_token); // Сохраняем токен
    return data;
  },

  // Вход
  login: async (email, password) => {
    const data = await fetchWithAuth('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.access_token); // Сохраняем токен
    return data;
  },

  // Генерация персонажа (теперь сохраняет на сервере)
  generate: async (race, className) => {
    return fetchWithAuth('/generate', {
      method: 'POST',
      body: JSON.stringify({ race, class_name: className }),
    });
  },

  // Получить всех моих героев
  getMyHeroes: async () => {
    return fetchWithAuth('/heroes');
  },

  // Удалить героя
  deleteHero: async (id) => {
    return fetchWithAuth(`/heroes/${id}`, { method: 'DELETE' });
  }
};