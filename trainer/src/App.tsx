import { useState } from "react";
import type { TrainingSet } from "./domain";
import type { Attempt, Result } from "./model/apiTypes";
import type { ConnectionConfig, AvailableSet } from "./api/trainerApi";
import { getAvailableSets, getSet, createAttempt, getAttempt, getResult } from "./api/trainerApi";
import { ConnectionScreen } from "./components/ConnectionScreen";
import { ModuleSelectionScreen } from "./components/ModuleSelectionScreen";
import { AttemptScreen } from "./AttemptScreen";
import { ResultScreen } from "./components/ResultScreen";

// Какие экраны у нас есть
type Screen = "connect" | "select-module" | "attempt" | "result";

export default function App() {
  const [screen, setScreen] = useState<Screen>("connect");
  
  // Данные подключения
  const [config, setConfig] = useState<ConnectionConfig | null>(null);
  
  // Данные для выбора модуля
  const [availableSets, setAvailableSets] = useState<AvailableSet[]>([]);
  const [currentAttemptId, setCurrentAttemptId] = useState<string | null>(null);
  
  // Данные для прохождения
  const [set, setSet] = useState<TrainingSet | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  // Общие состояния загрузки/ошибки
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Обработка нажатия "Подключиться"
  const handleConnect = async (newConfig: ConnectionConfig) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getAvailableSets(newConfig);
      setConfig(newConfig);
      setAvailableSets(data.sets);
      setCurrentAttemptId(data.currentAttemptId);
      setScreen("select-module");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка подключения");
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Запуск выбранного модуля
  const handleSelectModule = async (setId: string) => {
    if (!config) return;
    setIsLoading(true);
    setError(null);
    try {
      // Загружаем сам модуль (с заданиями)
      const loadedSet = await getSet(config, setId);
      
      let activeAttempt: Attempt;
      
      // Если сервер вернул currentAttemptId, проверяем, можно ли его продолжить
      if (currentAttemptId) {
        try {
          activeAttempt = await getAttempt(config, currentAttemptId);
          // Если попытка относится к другому модулю, создаем новую
          if (activeAttempt.setId !== setId) {
            activeAttempt = await createAttempt(config, setId);
          }
        } catch {
          // Если не удалось восстановить (например, 404), создаем новую
          activeAttempt = await createAttempt(config, setId);
        }
      } else {
        // Если нет указателя на попытку - создаем новую
        activeAttempt = await createAttempt(config, setId);
      }

      setSet(loadedSet);
      setAttempt(activeAttempt);
      
      // Если попытка уже была завершена, показываем результат
      if (activeAttempt.status === "submitted") {
        const res = await getResult(config, activeAttempt.id);
        setResult(res);
        setScreen("result");
      } else {
        setScreen("attempt");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка запуска модуля");
    } finally {
      setIsLoading(false);
    }
  };

  // Сброс и возврат к началу
  const handleRestart = () => {
    setAttempt(null);
    setResult(null);
    setScreen("select-module"); // Возвращаем к выбору модуля
  };

  return (
    <div style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      
      {/* ЭКРАН 1: ПОДКЛЮЧЕНИЕ */}
      {screen === "connect" && (
        <ConnectionScreen 
          onConnect={handleConnect} 
          isLoading={isLoading} 
          error={error} 
        />
      )}

      {/* ЭКРАН 2: ВЫБОР МОДУЛЯ */}
      {screen === "select-module" && (
        <ModuleSelectionScreen 
          sets={availableSets} 
          onSelect={handleSelectModule} 
          isLoading={isLoading} 
          error={error} 
        />
      )}

      {/* ЭКРАН 3: ПРОХОЖДЕНИЕ */}
      {screen === "attempt" && set && attempt && config && (
        <AttemptScreen 
          set={set} 
          attempt={attempt} 
          config={config} // Передаем конфиг для запросов
          onAttemptUpdate={setAttempt} 
          onResult={(res) => {
            setResult(res);
            setScreen("result");
          }}
          onRestart={handleRestart}
        />
      )}

      {/* ЭКРАН 4: РЕЗУЛЬТАТ */}
      {screen === "result" && result && (
        <ResultScreen 
          result={result} 
          onRestart={handleRestart} 
        />
      )}
    </div>
  );
}