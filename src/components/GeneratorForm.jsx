
import { useState } from "react";
import { RACES, CLASSES } from "../data/characterOptions";

function GeneratorForm({ onGenerate }) {
  const [raceId, setRaceId] = useState("human");
  const [classId, setClassId] = useState("fighter");

  const selectedRace = RACES.find(
    (race) => race.id === raceId
  );

  const selectedClass = CLASSES.find(
    (item) => item.id === classId
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    onGenerate(raceId, classId);
  };

  return (
    <form className="panel generator-form" onSubmit={handleSubmit}>
      <h2>Создание персонажа</h2>

      <div className="form-group">
        <label htmlFor="race">Раса</label>

        <select
          id="race"
          value={raceId}
          onChange={(event) => setRaceId(event.target.value)}
        >
          {RACES.map((race) => (
            <option key={race.id} value={race.id}>
              {race.name}
            </option>
          ))}
        </select>

        <p className="muted selection-description">
          {selectedRace.description}
        </p>
      </div>

      <div className="form-group">
        <label htmlFor="class">Класс</label>

        <select
          id="class"
          value={classId}
          onChange={(event) => setClassId(event.target.value)}
        >
          {CLASSES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>

        <p className="muted selection-description">
          {selectedClass.description}
        </p>
      </div>

      <button className="button button-primary" type="submit">
        🎲 Сгенерировать персонажа
      </button>
    </form>
  );
}

export default GeneratorForm;
