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
import { RouteMap } from "./RouteMap";
import { RouteStepList } from "./RouteStepList";
import { useDemoPanel } from "../screens/useDemoPanel";
import type { Profile } from "../screens/Test1Discovery";
import "./session.css";

type Screen = "navigation" | "report" | "review" | "saved" | "finish" | "steps" | "landmark" | "position" | "confirm-finish" | "discard" | "feedback";

export function Navigation({ routeId, profile }: { routeId: string; profile?: Profile }) {
  const store = useStore();
  const route = routes.find((item) => item.id === routeId);
  const steps = stepsForRoute(routeId);
  const [session, setSession] = useState(initialSession);
  const [view, setView] = useState<"instructions" | "map">("instructions");
  const panels = useDemoPanel<Screen>("navigation", Boolean(profile));
  const screen = panels.panel;
  const setScreen = panels.open;
  const [where, setWhere] = useState(false);
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [memo, setMemo] = useState<Blob | null>(null);
  const [saved, setSaved] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [notice, setNotice] = useState("");
  const [stepAnnouncement, setStepAnnouncement] = useState("");
  const [formError, setFormError] = useState(false);
  const discardFrom = useRef<"report" | "review">("report");
  const returnFocus = useRef("");
  const lastScreen = useRef<Screen>("navigation");
  const returnScreen = useRef<"navigation" | "finish">("navigation");
  const reportId = useRef("");
  const reportSubmitted = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  panels.onBack.current = (target) => {
    if (target === screen) return;
    if (screen === "discard") return discardFrom.current;
    if ((screen === "report" || screen === "review") && (category || text.trim() || memo)) {
      discardFrom.current = screen;
      return "discard";
    }
  };
  useEffect(() => {
    const previous = lastScreen.current;
    lastScreen.current = screen;
    if (profile && (screen === "navigation" || (screen === "finish" && previous !== "confirm-finish" && previous !== "navigation"))) {
      const control = document.getElementById(screen === "finish" ? "v3-feedback" : returnFocus.current);
      if (control) {
        control.focus();
        return;
      }
    }
    heading.current?.focus();
  }, [screen, profile]);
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
  const instruction = store.settings.detailLevel === "short"
    ? step.instructionShort
    : store.settings.detailLevel === "detailed" ? step.instructionDetailed : step.instructionStandard;
  const openPanel = (next: Screen, trigger: string) => {
    returnFocus.current = trigger;
    setScreen(next);
  };
  const startReport = () => {
    returnScreen.current = screen === "finish" || screen === "feedback" ? "finish" : "navigation";
    reportId.current = `${Date.now()}-${Math.random()}`;
    reportSubmitted.current = false;
    setMemo(null);
    setCategory("");
    setText("");
    setSaved(false);
    setFormError(false);
    setNotice("");
    if (screen === "navigation") returnFocus.current = "v3-report";
    setScreen("report", screen === "feedback");
  };
  const backFromReport = () => {
    if (profile) panels.close();
    else setScreen(returnScreen.current);
  };
  const cancelReport = () => {
    if (profile && (category || text.trim() || memo)) {
      discardFrom.current = screen === "review" ? "review" : "report";
      setScreen("discard", true);
    } else backFromReport();
  };
  const saveReport = () => {
    if (reportSubmitted.current) return;
    reportSubmitted.current = true;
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
    if (profile) {
      setNotice(ok ? "Сообщение сохранено на устройстве." : "Сообщение доступно только в текущем сеансе.");
      backFromReport();
    } else setScreen("saved");
  };
  if (profile && screen === "discard") return (
    <section className="session-stack">
      <h1 ref={heading} tabIndex={-1}>Удалить черновик?</h1>
      <p>Категория, описание и аудиозаметка будут удалены.</p>
      <Button onClick={() => setScreen(discardFrom.current, true)}>Продолжить редактирование</Button>
      <Button className="critical" variant="danger" onClick={backFromReport}>Удалить и вернуться</Button>
    </section>
  );
  if (screen === "report" || screen === "review" || screen === "saved")
    return (
      <section className="session-stack">
        <h1 ref={heading} tabIndex={-1}>
          {screen === "saved" ? "Сообщение" : profile && screen === "review" ? "Проверка сообщения" : "Сообщить о барьере"}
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
              aria-invalid={profile && formError && !category && !text.trim() ? true : undefined}
              aria-describedby={profile ? "v3-report-help" : undefined}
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
              placeholder={profile ? "Например, проход перекрыт" : undefined}
              aria-describedby={profile ? "v3-report-help" : undefined}
            />
            {profile && <p id="v3-report-help" role={formError && !category && !text.trim() ? "alert" : undefined}>Выберите категорию или добавьте описание.</p>}
            <DictationHint />
            <Recorder blob={memo} onChange={setMemo} />
            <button
              className="button button--primary"
              disabled={!profile && !category && !text.trim()}
              onClick={() => {
                if (profile && !category && !text.trim()) {
                  setFormError(true);
                  requestAnimationFrame(() => document.getElementById("report-category")?.focus());
                  return;
                }
                setScreen("review", Boolean(profile));
              }}
            >
              Проверить сообщение
            </button>
            <button
              className="button button--secondary"
              onClick={cancelReport}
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
            {profile && <p>Сообщение сохранится на этом устройстве. Аудиозаметка доступна в текущей вкладке.</p>}
            <button className="button button--primary" onClick={saveReport}>
              {profile ? "Сохранить и вернуться" : "Сохранить"}
            </button>
            <button
              className="button button--secondary"
              onClick={() => setScreen("report", Boolean(profile))}
            >
              Исправить
            </button>
            <button className="button button--quiet" onClick={cancelReport}>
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
  if (profile && screen === "confirm-finish") return (
    <section className="session-stack">
      <h1 ref={heading} tabIndex={-1}>Завершить маршрут?</h1>
      <p>{route.name} · шаг {session.index + 1} из {steps.length}</p>
      <Button onClick={panels.close}>{session.inaccurate ? "Вернуться к неточной позиции" : "Вернуться к шагу"}</Button>
      <Button className="critical" variant="danger" onClick={() => setScreen("finish", true)}>Завершить досрочно</Button>
    </section>
  );
  if (profile && screen === "feedback") return (
    <section className="session-stack">
      <h1 ref={heading} tabIndex={-1}>Отзыв о маршруте</h1>
      <p>Информации в демомаршруте было достаточно?</p>
      <Button onClick={() => { setNotice("Спасибо за обратную связь."); panels.close(); }}>Да</Button>
      <Button variant="secondary" onClick={startReport}>Есть изменения</Button>
      <Button variant="quiet" onClick={panels.close}>Пропустить</Button>
    </section>
  );
  if (profile && screen === "finish") {
    const completed = session.index === steps.length - 1 && !session.inaccurate;
    const inFavorites = store.favoriteRouteIds.includes(routeId);
    return (
      <section className="session-stack">
        <h1 ref={heading} tabIndex={-1}>{completed ? "Демомаршрут завершён" : "Маршрут завершён досрочно"}</h1>
        <p>{route.name} · шаг {session.index + 1} из {steps.length}</p>
        {completed && route.entranceDescription && <div className="surface"><h2>Вход</h2><p>{route.entranceDescription}</p></div>}
        <p className="v3-app-status" role="status">{notice}</p>
        <a className="button button--primary session-link critical" href="#/">На главную</a>
        <Button variant="secondary" onClick={() => setNotice(`${inFavorites ? "Маршрут убран из избранного." : "Маршрут добавлен в избранное."}${store.toggleRoute(routeId) ? "" : " Только в текущем сеансе."}`)}>{inFavorites ? "Убрать маршрут из избранного" : "Добавить маршрут в избранное"}</Button>
        <Button id="v3-feedback" variant="secondary" onClick={() => { setNotice(""); setScreen("feedback"); }}>Оставить отзыв</Button>
      </section>
    );
  }
  if (profile && (screen === "position" || screen === "steps" || screen === "landmark")) return (
    <section className="session-stack">
      <h1 ref={heading} tabIndex={-1}>{screen === "position" ? "Где я?" : screen === "steps" ? "Весь маршрут" : "Описание ориентира"}</h1>
      <p>{route.name} · шаг {session.index + 1} из {steps.length}</p>
      {screen === "position" && <>
        <div className="surface"><h2>Условная позиция</h2><p>{session.inaccurate ? "Позиция не подтверждена." : step.landmark || "Текущий участок демомаршрута."}</p></div>
        {!session.inaccurate && <Button variant="secondary" onClick={() => {
          setSession((previous) => ({ ...previous, inaccurate: true, paused: true }));
          returnFocus.current = "v3-retry";
          panels.close();
        }}>Местоположение неточно</Button>}
      </>}
      {screen === "steps" && <>
        <Button variant="secondary" onClick={() => document.getElementById("current-demo-step")?.focus()}>К текущему шагу</Button>
        <RouteStepList steps={steps} current={session.index} />
      </>}
      {screen === "landmark" && <div className="surface">
        <h2>{step.landmark || "Ориентир не указан"}</h2>
        <p>{step.instructionStandard}</p>
        {observations.map((item) => <p key={item.id}>{item.description} · {item.source}{item.observedAt && ` · ${item.observedAt}`}</p>)}
        {profile === "map" && <p className="muted">Фото в демокаталоге нет.</p>}
      </div>}
      <Button onClick={panels.close}>Вернуться</Button>
    </section>
  );
  if (profile) {
    const blocked = session.paused || session.inaccurate;
    const last = session.index === steps.length - 1;
    const mapVisible = view === "map" && !session.inaccurate;
    const changeStep = (direction: number) => {
      const next = advance(session, direction, steps.length);
      const nextStep = steps[next.index];
      setSession(next);
      setStepAnnouncement(`Шаг ${next.index + 1} из ${steps.length}. ${nextStep.instructionStandard}`);
      if (next.index === 0 || next.index === steps.length - 1) {
        requestAnimationFrame(() => document.getElementById(next.index === 0 ? "v3-next" : "v3-finish")?.focus());
      }
    };
    return (
      <section className="session-stack v3-navigation">
        <h1 ref={heading} tabIndex={-1}>Демомаршрут</h1>
        <p>{route.name} · <strong>Шаг {session.index + 1} из {steps.length}</strong></p>
        <span className="v3-sr-only" role="status">{stepAnnouncement}</span>
        {session.inaccurate ? (
          <div className="v3-warning stack">
            <h2>Местоположение неточно</h2>
            <p>Указания приостановлены. Проверьте условную позицию, чтобы продолжить.</p>
            <Button id="v3-retry" className="critical" onClick={() => {
              setSession((previous) => ({ ...previous, inaccurate: false, paused: true }));
              requestAnimationFrame(() => document.getElementById("v3-pause")?.focus());
            }}>Повторить проверку</Button>
          </div>
        ) : (
          <>
            {session.paused && <p role="status" className="v3-state">Демомаршрут на паузе</p>}
            <div className="surface session-instruction">
              <p className="session-eyebrow">Текущий участок</p>
              <p className="v3-distance">{step.segmentDistanceM} м</p>
              <p className={profile === "map" ? "hero" : "v3-linear-instruction"}>{instruction}</p>
            </div>
            {(warnings.length > 0 || otherObservations.some((item) => item.status === "unknown")) && (
              <div className="v3-warning">
                <h2><AlertTriangle aria-hidden="true" /> Предупреждение</h2>
                {[...warnings, ...otherObservations.filter((item) => item.status === "unknown")].map((item) => <p key={item.id}>{item.description}</p>)}
              </div>
            )}
          </>
        )}
        <div className="session-actions">
          {!session.inaccurate && <Button id="v3-pause" variant="secondary" onClick={() => setSession((previous) => ({ ...previous, paused: !previous.paused }))}>{session.paused ? "Продолжить" : "Пауза"}</Button>}
          <Button id="v3-position" variant="secondary" onClick={() => openPanel("position", "v3-position")}><MapPin aria-hidden="true" size={18} /> Где я?</Button>
        </div>
        {profile === "map" && !session.inaccurate && (
          <div className="stack">
            {mapVisible && <div className="surface session-map" id="v3-map"><h2>Условная схема маршрута</h2><RouteMap steps={steps} current={session.index} warnings={warnings} /></div>}
            <Button variant="secondary" aria-expanded={mapVisible} aria-controls={mapVisible ? "v3-map" : undefined} onClick={() => setView(mapVisible ? "instructions" : "map")}>{mapVisible ? "Свернуть карту" : "Развернуть карту"}</Button>
          </div>
        )}
        {!session.inaccurate && <Button id="v3-landmark" variant="secondary" onClick={() => openPanel("landmark", "v3-landmark")}>{profile === "map" ? "Ориентир и фото" : "Описание ориентира"}</Button>}
        {profile === "map" && mapVisible && <Button variant="quiet" onClick={() => document.getElementById("v3-steps")?.focus()}>Все действия</Button>}
        {!blocked && <SpeechControls label="Повторить инструкцию" resetKey={`${session.index}-${screen}`} text={`${instruction} ${warnings.map((item) => `Предупреждение: ${item.description}.`).join(" ")}`} />}
        <Button id="v3-steps" variant="secondary" onClick={() => openPanel("steps", "v3-steps")}>Весь маршрут</Button>
        <Button id="v3-report" variant="secondary" onClick={startReport}>Сообщить о барьере</Button>
        <p className="v3-app-status" role="status">{notice}</p>
        <section className="session-simulation" aria-labelledby="v3-sim-heading">
          <h2 id="v3-sim-heading">Управление симуляцией</h2>
          <div className="session-actions">
            <Button variant="secondary" disabled={blocked || session.index === 0} onClick={() => changeStep(-1)}>Предыдущий демошаг</Button>
            <Button id="v3-next" disabled={blocked || last} onClick={() => changeStep(1)}>Следующий демошаг</Button>
          </div>
        </section>
        <Button id="v3-finish" variant="danger" className="critical" onClick={() => { setNotice(""); openPanel(last && !session.inaccurate ? "finish" : "confirm-finish", "v3-finish"); }}>Завершить</Button>
        <p className="demo-notice">Шаги переключаются вручную. Данные демонстрационные.</p>
      </section>
    );
  }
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
          <RouteMap steps={steps} current={session.index} warnings={warnings} />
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
