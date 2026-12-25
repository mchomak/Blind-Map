import { useEffect, useRef, useState } from "react";
import { ScanLine } from "lucide-react";
import { routes, surveyCandidates } from "../data";
import { useStore } from "../state/store";
import { Button } from "../components/ui";
import "./session.css";

export function Survey({ isTest1 = false }: { isTest1?: boolean }) {
  const store = useStore();
  const [routeId, setRouteId] = useState(routes[0]?.id || "");
  const [stage, setStage] = useState<"prepare" | "active" | "result" | "saved">(
    "prepare",
  );
  const [note, setNote] = useState("");
  const [marked, setMarked] = useState(false);
  const [stored, setStored] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [stage, confirmCancel]);
  const id = useRef(`${Date.now()}-${Math.random()}`);
  const save = () => {
    const ok = store.addSurvey({
      id: id.current,
      routeId,
      stage: "result",
      progress: 100,
      observations: [
        ...surveyCandidates.map((candidate) => candidate.description),
        ...(marked || (isTest1 && note.trim()) ? [note.trim() || "Объект отмечен вручную"] : []),
      ],
      status: "local-pending",
    });
    setStored(ok);
    setStage("saved");
  };
  if (confirmCancel) return (
    <section className="session-stack">
      <h1 ref={heading} tabIndex={-1}>Удалить черновик обследования?</h1>
      <p>Заметка и ручная отметка будут удалены.</p>
      <Button onClick={() => setConfirmCancel(false)}>Продолжить обследование</Button>
      <a className="button button--danger session-link critical" href="#/settings">Удалить и вернуться</a>
    </section>
  );
  return (
    <section className="session-stack">
      <p className="session-eyebrow">ДОПОЛНИТЕЛЬНЫЙ РЕЖИМ</p>
      <h1 ref={heading} tabIndex={-1}>
        Обследование городской среды
        {stage === "active"
          ? ": демонстрация"
          : stage === "result"
            ? ": результаты"
            : stage === "saved"
              ? stored
                ? ": сохранено"
                : ": только в памяти"
              : ""}
      </h1>
      {stage === "prepare" && (
        <>
          <p>
            Посмотрите, как может выглядеть процесс обследования маршрута. Все
            материалы здесь условные.
          </p>
          <div className="surface">
            <fieldset className="survey-routes">
              <legend>Демонстрационный маршрут</legend>
              {routes.map((route) => (
                <label key={route.id}>
                  <input
                    type="radio"
                    name="survey-route"
                    value={route.id}
                    checked={routeId === route.id}
                    onChange={() => setRouteId(route.id)}
                  />
                  <span>{route.name}</span>
                </label>
              ))}
            </fieldset>
            <p>
              В будущем видео, местоположение и комментарии помогут подготовить
              объекты для проверки.
            </p>
          </div>
          <p>Камера, микрофон и GPS не используются.</p>
          <button
            className="button button--primary"
            onClick={() => setStage("active")}
          >
            Начать демонстрацию обследования
          </button>
          <a
            className="button button--secondary session-link"
            href="#/settings"
          >
            Вернуться в настройки
          </a>
        </>
      )}
      {stage === "active" && (
        <>
          <p>{isTest1 ? routes.find((route) => route.id === routeId)?.name : "Условный прогресс обследования"}</p>
          <progress max="100" value="50" aria-label="Прогресс обследования" />
          <div className="survey-scene surface">
            <svg
              className="survey-illustration"
              viewBox="0 0 300 130"
              role="img"
              aria-label="Условная иллюстрация улицы со зданиями и пешеходным переходом"
            >
              <path
                d="M0 95 H300 M0 120 H300 M20 95 V25 H100 V95 M200 95 V15 H280 V95 M30 37 H45 V52 H30 Z M61 37 H76 V52 H61 Z M30 63 H45 V78 H30 Z M61 63 H76 V78 H61 Z M211 28 H228 V44 H211 Z M244 28 H261 V44 H244 Z M211 55 H228 V71 H211 Z M244 55 H261 V71 H244 Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                d="M105 98 h16 l-6 19 h-18 z M132 98 h16 l-2 19 h-18 z M159 98 h16 l2 19 h-18 z M186 98 h16 l6 19 h-18 z"
                fill="var(--primary)"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M155 24 v55 M145 25 h20 v23 h-20 z"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <circle
                cx="155"
                cy="36"
                r="5"
                fill="var(--primary)"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
            <p>Иллюстрация, не изображение с камеры</p>
          </div>
          <label htmlFor="survey-note">Заметка об объекте</label>
          <textarea
            id="survey-note"
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <button
            className="button button--secondary"
            onClick={() => setMarked(true)}
          >
            Отметить объект
          </button>
          {marked && <p role="status">Объект отмечен вручную.</p>}
          <button
            className="button button--primary"
            onClick={() => setStage("result")}
          >
            Далее: результаты
          </button>
        </>
      )}
      {stage === "result" && (
        <>
          <h2>Кандидаты объектов</h2>
          <p>
            Алгоритм ИИ не запускался. Это заранее подготовленный
            демонстрационный результат, требующий проверки.
          </p>
          {surveyCandidates.map((candidate) => (
            <div className="surface" key={candidate.id}>
              <ScanLine aria-hidden="true" />
              <h3>{candidate.description}</h3>
              <p>{candidate.source}</p>
              <strong>{candidate.status}</strong>
            </div>
          ))}
          {(marked || (isTest1 && note.trim())) && <p>Ручная {marked ? "отметка" : "заметка"}: {note.trim() || "Объект отмечен"}</p>}
          {isTest1 && <Button variant="secondary" onClick={() => setStage("active")}>К заметке</Button>}
          <button className="button button--primary" onClick={save}>
            Сохранить деморезультат
          </button>
        </>
      )}
      {(stage === "active" || stage === "result") && (isTest1 && (marked || note.trim()) ? (
        <Button variant="quiet" onClick={() => setConfirmCancel(true)}>Отменить обследование</Button>
      ) : (
        <a className="button button--quiet session-link" href="#/settings">
          Отменить обследование и вернуться
        </a>
      ))}
      {stage === "saved" && (
        <>
          <p role="status">
            {stored
              ? "Деморезультат сохранён на устройстве."
              : "Не удалось сохранить на устройстве. Результат доступен только в текущем сеансе."}
          </p>
          <p>Кандидаты ожидают проверки и не добавлены в данные маршрута.</p>
          <button
            onClick={() => {
              window.location.hash = "/settings";
            }}
            className="button button--primary session-link"
          >
            Вернуться в настройки
          </button>
        </>
      )}
    </section>
  );
}
