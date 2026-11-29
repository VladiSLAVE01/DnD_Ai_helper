
import { useState } from "react";

import GeneratorForm from "../components/GeneratorForm";
import CharacterResult from "../components/CharacterResult";

import { RACES, CLASSES } from "../data/characterOptions";
import { findRace, findClass, generateCharacter } from "../utils/characterRules";
import { addCharacter } from "../utils/storage";

function GeneratorPage() {
  const [character, setCharacter] = useState(null);

  const handleGenerate = (raceId, classId) => {
    const selectedRace = findRace(raceId, RACES);
    const selectedClass = findClass(classId, CLASSES);



    const newCharacter = generateCharacter(
      selectedRace,
      selectedClass
    );

    setCharacter(newCharacter);
  };

      const handleSave = (character) => {
  addCharacter(character);
  alert("Персонаж сохранён!");
};

  return (
    <main className="page">
      <div className="generator-layout">
        <GeneratorForm onGenerate={handleGenerate} />

        <CharacterResult
  character={character}
  onSave={handleSave}
/>
      </div>
    </main>
  );
}

export default GeneratorPage;
