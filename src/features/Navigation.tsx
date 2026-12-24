import { SpeechControls, DictationHint } from "../voice/Voice";
import { AudioPreview, Recorder } from "../voice/Recorder";
import { useEffect, useRef, useState } from "react";
import {
  Map,
  Navigation as NavigationIcon,
  AlertTriangle,
  MapPin,
} from "lucide-react";
import { observationsForStep, places, routes, stepsForRoute } from "../data";
import { useStore } from "../state/store";
import { Button } from "../components/ui";
import { advance, initialSession, visibleRouteSteps } from "./session";
import "./session.css";

export function Navigation({ routeId }: { routeId: string }) {
  const store = useStore();
  const route = routes.find((item) => item.id === routeId);
  const steps = stepsForRoute(routeId);
  const [session, setSession] = useState(initialSession);
  const [view, setView] = useState<"instructions" | "map">("instructions");
  const [screen, setScreen] = useState<
    "navigation" | "report" | "review" | "saved" | "finish"
  >("navigation");
  const [where, setWhere] = useState(false);
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [memo, setMemo] = useState<Blob | null>(null);
  const [saved, setSaved] = useState(false);
  const [feedback, setFeedback] = useState("");
  const returnScreen = useRef<"navigation" | "finish">("navigation");
  const reportId = useRef("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [screen]);
  if (!route || !steps.length)
    return (
      <>
        <h1>Маршрут не найден</h1>
        <a href="#/">На главную</a>
      </>
    );
  const step = steps[session.index];
  const destination = places.find((place) => place.id === route.destinationId);
  const observations = observationsForStep(step.id);
  const warnings = observations.filter((item) =>
    step.barrierIds.includes(item.id),
  );
  const otherObservations = observations.filter(
    (item) => !step.barrierIds.includes(item.id),
  );
  const startReport = () => {
    returnScreen.current = screen === "finish" ? "finish" : "navigation";
    reportId.current = `${Date.now()}-${Math.random()}`;
    setMemo(null);
    setCategory("");
    setText("");
    setScreen("report");
  };
  const backFromReport = () => setScreen(returnScreen.current);
  const saveReport = () => {
    if (saved) return;
    setSaved(true);
    const ok = store.addReport({
      id: reportId.current,
      routeId,
      stepId: step.id,
      category: category || undefined,
      text: text.trim() || undefined,
      createdAt: new Date().toISOString(),
      locationLabel: `Демонстрационный шаг ${session.index + 1}`,
      status: "local-pending",
    });
    if (memo) store.setAudioMemo(reportId.current, memo);
    setSaved(ok);
    setScreen("saved");
  };
  if (screen === "report" || screen === "review" || screen === "saved")
    return (
      <section className="session-stack">
        <h1 ref={heading} tabIndex={-1}>
          {screen === "saved" ? "Сообщение" : "Сообщить о барьере"}
        </h1>
        {screen === "report" && (
          <>
            <p>
              Остановитесь в удобном месте, прежде чем заполнить сообщение.
              Выберите категорию или добавьте описание.
            </p>
            <p>
              Маршрут «{route.name}», шаг {session.index + 1} из {steps.length}.
              Местоположение условное.
            </p>
            <label htmlFor="report-category">Категория</label>
            <select
              id="report-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">Не выбрана</option>
              {[
                "Перекрытие",
                "Ремонт",
                "Повреждение тротуара",
                "Светофор",
                "Тактильная плитка",
                "Вход",
                "Другое",
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <label htmlFor="report-text">Описание</label>
            <textarea
              id="report-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={4}
            />
            <DictationHint />
            <Recorder blob={memo} onChange={setMemo} />
            <button
              className="button button--primary"
              disabled={!category && !text.trim()}
              onClick={() => setScreen("review")}
            >
              Проверить сообщение
            </button>
            <button
              className="button button--secondary"
              onClick={backFromReport}
            >
              Отмена
            </button>
          </>
        )}
        {screen === "review" && (
          <>
            <p>Проверьте сообщение перед сохранением.</p>
            <div className="surface">
              <p>
                Аудиозаметка:{" "}
                {memo ? "добавлена, только в памяти вкладки" : "нет"}
              </p>
              {memo && <AudioPreview blob={memo} />}
              <p>Категория: {category || "не указана"}</p>
              <p>Описание: {text || "не указано"}</p>
              <p>
                Место: условный шаг {session.index + 1}, {route.name}
              </p>
            </div>
            <button className="button button--primary" onClick={saveReport}>
              Сохранить
            </button>
            <button
              className="button button--secondary"
              onClick={() => setScreen("report")}
            >
              Исправить
            </button>
            <button className="button button--quiet" onClick={backFromReport}>
              Отмена
            </button>
          </>
        )}
        {screen === "saved" && (
          <>
            {store.audioMemos[reportId.current] && (
              <>
                <p>Аудиозаметка доступна только в памяти этой вкладки.</p>
                <AudioPreview blob={store.audioMemos[reportId.current]} />
              </>
            )}
            <p>
              {saved
                ? "Сообщение сохранено на устройстве (демо)."
                : "Не удалось сохранить на устройстве. Запись доступна только в текущем сеансе."}
            </p>
            <p>
              Ожидает проверки — это демонстрационный статус, сообщение не
              отправлено на сервер.
            </p>
            <button
              className="button button--primary"
              onClick={() => {
                setSaved(false);
                backFromReport();
              }}
            >
              Вернуться
            </button>
          </>
        )}
      </section>
    );
  if (screen === "finish")
    return (
      <section className="session-stack">
        <h1 ref={heading} tabIndex={-1}>
          Демонавигация завершена
        </h1>
        <p>
          {session.index === steps.length - 1
            ? `Достигнут последний демонстрационный шаг. ${route.entranceDescription || destination?.entranceDescription || "Описание входа отсутствует."}`
            : "Демонстрация завершена досрочно."}
        </p>
        <p>Виртуальное прохождение не подтверждает состояние улицы.</p>
        <fieldset>
          <legend>Информация соответствовала действительности?</legend>
          {["Да", "Есть изменения", "Пропустить"].map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="feedback"
                checked={feedback === value}
                onChange={() => setFeedback(value)}
              />{" "}
              {value}
            </label>
          ))}
        </fieldset>
        {feedback === "Да" && <p role="status">Спасибо за обратную связь.</p>}
        {feedback === "Есть изменения" && (
          <Button variant="secondary" onClick={startReport}>
            Сообщить об изменениях
          </Button>
        )}
        <button
          className="button button--secondary"
          onClick={() => {
            if (!store.favoriteRouteIds.includes(routeId))
              store.toggleRoute(routeId);
          }}
        >
          Сохранить маршрут
        </button>
        <a className="button button--primary session-link" href="#/">
          На главную
        </a>
      </section>
    );
  return (
    <section className="session-stack">
      <div>
        <p className="session-eyebrow">ДЕМОМАРШРУТ · {route.name}</p>
        <h1 ref={heading} tabIndex={-1}>
          Навигация
        </h1>
        <p>{destination?.name}</p>
      </div>
      <div className="session-tabs">
        <button
          className="button button--secondary"
          aria-pressed={view === "instructions"}
          onClick={() => setView("instructions")}
        >
          Инструкции
        </button>
        <button
          className="button button--secondary"
          aria-pressed={view === "map"}
          onClick={() => setView("map")}
        >
          Карта
        </button>
      </div>
      <div className="session-progress">
        <span role="status" aria-live="polite">
          Шаг {session.index + 1} из {steps.length}
        </span>
        <span>Осталось примерно {step.remainingDistanceM} м</span>
        <progress
          max={steps.length}
          value={session.index + 1}
          aria-label="Прогресс демонстрации"
        />
      </div>
      {view === "map" && visibleRouteSteps(session, steps).length > 0 && (
        <div className="session-map surface">
          <svg
            viewBox="0 0 320 150"
            role="img"
            aria-label={`Условная схема: шаг ${session.index + 1} из ${steps.length}, от начала к конечной точке`}
          >
            <polyline
              points={steps
                .map(
                  (item) =>
                    `${item.schemePoint.x * 3},${item.schemePoint.y * 1.4}`,
                )
                .join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity=".7"
            />
            <rect
              x={steps[0].schemePoint.x * 3 - 13}
              y={steps[0].schemePoint.y * 1.4 - 13}
              width="26"
              height="26"
              rx="3"
              fill="none"
              stroke="var(--text)"
              strokeWidth="2"
            />
            <path
              d={`M${steps[steps.length - 1].schemePoint.x * 3} ${steps[steps.length - 1].schemePoint.y * 1.4 - 16} l16 16 l-16 16 l-16 -16 z`}
              fill="none"
              stroke="var(--text)"
              strokeWidth="2"
            />
            {steps.map((item, index) => (
              <g key={item.id}>
                <circle
                  cx={item.schemePoint.x * 3}
                  cy={item.schemePoint.y * 1.4}
                  r={index === session.index ? 12 : 7}
                  fill={
                    index === session.index ? "var(--primary)" : "currentColor"
                  }
                  stroke="var(--text)"
                  strokeWidth="3"
                />
                {item.barrierIds.length > 0 && (
                  <path
                    d={`M${item.schemePoint.x * 3 + 11} ${item.schemePoint.y * 1.4 - 17} l8 -14 l8 14 z`}
                    fill="var(--primary)"
                    stroke="var(--text)"
                    strokeWidth="2"
                  />
                )}
              </g>
            ))}
          </svg>
          <div className="session-map-legend">
            <span>□ Старт</span>
            <span>◇ Финиш</span>
            <span>● Текущий шаг</span>
            <span>△ Барьер</span>
          </div>
          <p>
            Условная схема, не карта и не GPS. От начала к месту назначения;
            текущий шаг {session.index + 1}.{" "}
            {warnings.length
              ? `На шаге отмечено: ${warnings.map((w) => w.description).join(", ")}.`
              : ""}
          </p>
          <details>
            <summary>Маршрут по шагам</summary>
            <ol>
              {steps.map((item, index) => (
                <li key={item.id}>
                  <strong>
                    {index === session.index ? "Текущий шаг: " : ""}
                    {item.instructionStandard}
                  </strong>{" "}
                  — {item.segmentDistanceM} м.{" "}
                  {observationsForStep(item.id)
                    .filter((observation) =>
                      item.barrierIds.includes(observation.id),
                    )
                    .map(
                      (observation) => `Барьер: ${observation.description}. `,
                    )
                    .join("")}
                </li>
              ))}
            </ol>
          </details>
        </div>
      )}
      <div className="surface session-instruction">
        <p className="session-eyebrow">ТЕКУЩИЙ УЧАСТОК</p>
        {!session.inaccurate && (
          <div className="session-distance">
            <NavigationIcon aria-hidden="true" size={32} />
            <p>
              <span>Примерно</span>
              <strong>{step.segmentDistanceM} м</strong>
            </p>
          </div>
        )}
        {session.inaccurate ? (
          <p className="hero">Местоположение неточно</p>
        ) : (
          <p className="hero">
            {store.settings.detailLevel === "short"
              ? step.instructionShort
              : store.settings.detailLevel === "detailed"
                ? step.instructionDetailed
                : step.instructionStandard}
          </p>
        )}
        {!session.inaccurate && step.landmark && (
          <p>Ориентир: {step.landmark}</p>
        )}
      </div>
      {warnings.map((w) => (
        <div className="alert" key={w.id}>
          <AlertTriangle aria-hidden="true" />
          <div>
            <strong>Предупреждение</strong>
            <p>{w.description}</p>
          </div>
        </div>
      ))}
      {otherObservations.map((item) => (
        <div className="surface" key={item.id}>
          <strong>Наблюдение</strong>
          <p>
            {item.description} {item.status === "unknown" ? "(неизвестно)" : ""}
          </p>
        </div>
      ))}
      {session.inaccurate && (
        <div className="alert">
          Демонстрационная проверка указала на неточность. Инструкции
          приостановлены.
          <button
            className="button button--secondary"
            onClick={() =>
              setSession((s) => ({ ...s, inaccurate: false, paused: true }))
            }
          >
            Повторить проверку
          </button>
        </div>
      )}
      {where && (
        <div className="surface">
          <p>
            <MapPin aria-hidden="true" /> Условное местоположение: шаг{" "}
            {session.index + 1} маршрута «{route.name}». Это не GPS.
          </p>
          <button
            className="button button--secondary"
            onClick={() => {
              setSession((s) => ({ ...s, inaccurate: true, paused: true }));
              setWhere(false);
            }}
          >
            Местоположение неточно
          </button>
        </div>
      )}
      {session.paused && !session.inaccurate && (
        <p role="status">Демонстрация на паузе</p>
      )}
      {!session.paused && !session.inaccurate && (
        <SpeechControls
          label="Повторить инструкцию"
          resetKey={`${session.index}-${session.paused}-${session.inaccurate}-${view}-${screen}`}
          text={`${warnings.map((w) => `Предупреждение: ${w.description}.`).join(" ")} ${step.instructionStandard}`}
        />
      )}
      <div
        className="session-simulation"
        role="group"
        aria-label="Управление симуляцией"
      >
        <p className="session-eyebrow">УПРАВЛЕНИЕ СИМУЛЯЦИЕЙ</p>
        <div className="session-actions">
          <button
            className="button button--secondary"
            disabled={
              session.index === 0 || session.paused || session.inaccurate
            }
            onClick={() => setSession((s) => advance(s, -1, steps.length))}
          >
            Предыдущий шаг
          </button>
          <button
            className="button button--primary"
            disabled={
              session.index === steps.length - 1 ||
              session.paused ||
              session.inaccurate
            }
            onClick={() => setSession((s) => advance(s, 1, steps.length))}
          >
            Следующий шаг
          </button>
        </div>
      </div>
      <div className="session-actions">
        <button
          className="button button--secondary"
          onClick={() => setWhere(!where)}
        >
          <Map aria-hidden="true" size={18} /> Где я?
        </button>
        <button className="button button--secondary" onClick={startReport}>
          Сообщить о барьере
        </button>
        <button
          className="button button--secondary"
          disabled={session.inaccurate}
          onClick={() => setSession((s) => ({ ...s, paused: !s.paused }))}
        >
          {session.paused ? "Продолжить" : "Пауза"}
        </button>
        <button
          className="button button--quiet"
          onClick={() => setScreen("finish")}
        >
          Завершить
        </button>
      </div>
      <p className="muted">
        Шаги переключаются вручную. Это демонстрация, а не навигация в реальном
        времени.
      </p>
    </section>
  );
}
