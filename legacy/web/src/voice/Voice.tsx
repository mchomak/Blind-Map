import { useEffect, useState } from "react";
import { speakLocal } from "./speech";
export function SpeechControls({
  text,
  label,
  resetKey,
}: {
  text: string;
  label: string;
  resetKey?: string;
}) {
  const [message, setMessage] = useState("");
  const [rate, setRate] = useState(1);
  useEffect(
    () => () => {
      window.speechSynthesis?.cancel();
    },
    [resetKey],
  );
  return (
    <details>
      <summary>Озвучивание</summary>
      <p>
        Озвучивание запускается только по запросу. Нужен локальный русский голос
        браузера.
      </p>
      <label>
        Скорость{" "}
        <select value={rate} onChange={(e) => setRate(Number(e.target.value))}>
          <option value={0.8}>Медленно</option>
          <option value={1}>Обычно</option>
          <option value={1.2}>Быстро</option>
        </select>
      </label>
      <button
        className="button button--secondary"
        onClick={() => {
          if (
            !window.speechSynthesis ||
            !window.SpeechSynthesisUtterance ||
            !speakLocal(
              text,
              window.speechSynthesis,
              window.SpeechSynthesisUtterance,
              rate,
              () =>
                setMessage(
                  "Не удалось воспроизвести речь. Используйте текст или экранный диктор.",
                ),
            )
          )
            setMessage(
              "Локальный русский голос недоступен. Используйте текст или экранный диктор.",
            );
          else setMessage("");
        }}
      >
        {label}
      </button>
      <button
        className="button button--quiet"
        onClick={() => window.speechSynthesis?.cancel()}
      >
        Остановить озвучивание
      </button>
      {message && <p role="status">{message}</p>}
    </details>
  );
}
export function DictationHint() {
  return (
    <details>
      <summary>Голосовой ввод</summary>
      <p>
        Можно использовать диктовку системной клавиатуры. Её обработка и
        приватность зависят от настроек устройства; проверьте текст перед
        сохранением.
      </p>
    </details>
  );
}
