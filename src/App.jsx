
import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import Header from "./components/Header";
import LoginPage from "./pages/LoginPage";
import GeneratorPage from "./pages/GeneratorPage";
import CharactersPage from "./pages/CharactersPage";

import "./App.css";

function App() {
  const [isDark, setIsDark] = useState(true);

  // Проверяем, был ли пользователь авторизован ранее
  const [isLoggedIn, setIsLoggedIn] = useState(
    () => localStorage.getItem("cg.isLoggedIn") === "true"
  );

  // Загружаем сохранённых персонажей
  const [characters, setCharacters] = useState(() => {
    const savedCharacters = localStorage.getItem("characters");
    return savedCharacters ? JSON.parse(savedCharacters) : [];
  });

  // Сохраняем персонажей при изменении списка
  useEffect(() => {
    localStorage.setItem("characters", JSON.stringify(characters));
  }, [characters]);
  useEffect(() => {
  document.documentElement.setAttribute(
    "data-ui-theme",
    isDark ? "dark" : "light"
  );
}, [isDark]);

  // Вход
  const handleLogin = () => {
    localStorage.setItem("cg.isLoggedIn", "true");
    setIsLoggedIn(true);
  };

  // Выход
  const handleLogout = () => {
    localStorage.removeItem("cg.isLoggedIn");
    setIsLoggedIn(false);
  };

  // Удаление персонажа
  const deleteCharacter = (id) => {
    setCharacters((previousCharacters) =>
      previousCharacters.filter((character) => character.id !== id)
    );
  };

  return (
    <div className={`app ${isDark ? "dark" : "light"}`}>
      <Header
        isDark={isDark}
        setIsDark={setIsDark}
        isLoggedIn={isLoggedIn}
        onLogout={handleLogout}
      />

      <Routes>
        <Route
          path="/login"
          element={
            isLoggedIn ? (
              <Navigate to="/generator" replace />
            ) : (
              <LoginPage onLogin={handleLogin} />
            )
          }
        />

        <Route
          path="/generator"
          element={
            isLoggedIn ? (
              <GeneratorPage
                characters={characters}
                setCharacters={setCharacters}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/characters"
          element={
            isLoggedIn ? (
              <CharactersPage
                characters={characters}
                deleteCharacter={deleteCharacter}
                setCharacters={setCharacters}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
      </Routes>
    </div>
  );
}

export default App;
