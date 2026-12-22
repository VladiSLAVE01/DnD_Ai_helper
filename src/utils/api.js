const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Получить токен из localStorage
export const getToken = () => localStorage.getItem('cg.token');

// Сохранить токен
export const setToken = (token) => localStorage.setItem('cg.token', token);

// Удалить токен (выход)
export const removeToken = () => localStorage.removeItem('cg.token');

function extractDetail(data, fallback) {
  if (!data) return fallback;
  const detail = data.detail ?? data.message;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    // Ошибки валидации FastAPI: [{ loc, msg, ... }]
    const messages = detail
      .map((item) => (typeof item === 'string' ? item : item?.msg))
      .filter(Boolean);
    if (messages.length) return messages.join(' ');
  }
  if (detail && typeof detail === 'object') {
    if (typeof detail.message === 'string') return detail.message;
    return JSON.stringify(detail);
  }
  return fallback;
}

// Обертка для fetch с токеном
const fetchWithAuth = async (url, options = {}) => {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let response;
  try {
    response = await fetch(`${API_URL}${url}`, { ...options, headers });
  } catch {
    const error = new Error('Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.');
    error.status = 0;
    throw error;
  }

  if (!response.ok) {
    let data = null;
    try {
      data = await response.json();
    } catch {
      // тело ответа может быть пустым или не JSON
    }
    const error = new Error(extractDetail(data, `Ошибка запроса (${response.status})`));
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return null;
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

  // Повторная отправка кода подтверждения
  resendCode: async (email) => {
    return fetchWithAuth('/auth/resend-code', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  // Подтверждение почты (получение токена)
  verifyEmail: async (email, code) => {
    const data = await fetchWithAuth('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
    setToken(data.access_token);
    return data;
  },

  // Вход
  login: async (email, password) => {
    const data = await fetchWithAuth('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.access_token);
    return data;
  },

  // Текущий пользователь
  me: async () => {
    return fetchWithAuth('/auth/me');
  },

  // Доступные расы и классы из датасета
  available: async () => {
    return fetchWithAuth('/available');
  },

  // Генерация персонажа (сразу сохраняет героя на сервере)
  generate: async (race, className) => {
    return fetchWithAuth('/generate', {
      method: 'POST',
      body: JSON.stringify({ race, class_name: className }),
    });
  },

  // Пакетная генерация без сохранения (для сравнения вариантов)
  generateBatch: async (items) => {
    return fetchWithAuth('/generate/batch', {
      method: 'POST',
      body: JSON.stringify(items.map(({ race, className }) => ({ race, class_name: className }))),
    });
  },

  // Получить всех моих героев
  getMyHeroes: async () => {
    return fetchWithAuth('/heroes');
  },

  // Получить одного героя
  getHero: async (id) => {
    return fetchWithAuth(`/heroes/${id}`);
  },

  // Удалить героя
  deleteHero: async (id) => {
    return fetchWithAuth(`/heroes/${id}`, { method: 'DELETE' });
  },
};
