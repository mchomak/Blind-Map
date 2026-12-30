import { SpeechControls } from "../voice/Voice";
import { AppHeader, Button, DemoNotice } from "../components/ui";
import {
  freshnessLabels,
  observationsForRoute,
  places,
  statusLabels,
  stepsForRoute,
  type Route,
} from "../data";
import { useStore } from "../state/store";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Clock, Footprints, TriangleAlert } from "lucide-react";
import { routesForPlace } from "../data";
import { RouteStepList } from "../features/RouteStepList";
import { useDemoPanel } from "./useDemoPanel";

export function RoutePreview({
  route,
  back,
  go,
  start,
  isTest1 = false,
}: {
  route?: Route;
  back: () => void;
  go: (path: string, replace?: boolean) => void;
  start: (id: string) => void;
  isTest1?: boolean;
}) {
  const store = useStore();
  const details = useDemoPanel<"preview" | "steps">("preview", isTest1);
  const v3Root = useRef<HTMLDivElement>(null);
  const [saveStatus, setSaveStatus] = useState("");
  useEffect(() => {
    if (!isTest1) return;
    const heading = v3Root.current?.querySelector("h1");
    const target = details.restoring.current ? v3Root.current?.querySelector<HTMLButtonElement>("#preview-steps") : heading;
    details.restoring.current = false;
    heading?.setAttribute("tabindex", "-1");
    target?.focus();
  }, [details.panel, details.restoring, isTest1]);
  const destination = route && places.find((p) => p.id === route.destinationId);
  const steps = route ? stepsForRoute(route.id) : [];
  const observations = route ? observationsForRoute(route.id) : [];
  const barrierIds = new Set(steps.flatMap((s) => s.barrierIds));
  const barriers = observations.filter(
    (o) => barrierIds.has(o.id) && o.status === "yes",
  );
  const facts = observations.filter(
    (o) => !barrierIds.has(o.id) && o.status !== "unknown",
  );
  const unknown = observations.filter((o) => o.status === "unknown");
  const describe = (o: (typeof observations)[number]) => (
    <>
      {o.description}
      {o.freshness === "stale" && " — требуется актуализация"}
      {o.observedAt && ` · ${o.observedAt}`}
    </>
  );
  if (isTest1) {
    const alternate = route && routesForPlace(route.destinationId).filter((candidate) => candidate.id !== route.id);
    const saved = Boolean(route && store.favoriteRouteIds.includes(route.id));
    if (route && details.panel === "steps") return (
      <div className="stack" ref={v3Root}>
        <AppHeader title="Шаги и подробности" onBack={details.close} showBackLabel />
        <p>{route.name} · {destination?.name}</p>
        <RouteStepList steps={steps} />
        {route.entranceDescription && <p><strong>Вход:</strong> {route.entranceDescription}</p>}
        {[...barriers, ...facts, ...unknown].map((item) => (
          <div className="surface" key={item.id}><strong>{item.status === "unknown" ? "Неизвестно" : item.type}</strong><p>{describe(item)}</p><p>Источник: {item.source}</p></div>
        ))}
        <SpeechControls label="Озвучить маршрут" resetKey={route.id} text={steps.map((step) => step.instructionStandard).join(" ")} />
        <Button variant="secondary" onClick={details.close}>Вернуться к маршруту</Button>
      </div>
    );
    return (
      <div className="stack" ref={v3Root}>
        <AppHeader title={destination?.name ?? "Маршрут недоступен"} onBack={back} showBackLabel />
        {route ? <>
          <div className="surface v3-overview">
            <h2>{route.name}</h2>
            <div className="row v3-metrics"><span><Footprints aria-hidden="true" /> {route.distanceM} м</span><span><Clock aria-hidden="true" /> ≈ {route.durationMin} мин</span></div>
            <p>{statusLabels[route.surveyStatus]} по данным демо{route.checkedAt && ` · ${route.checkedAt}`}</p>
            <p>{freshnessLabels[route.freshness]}</p>
            {route.recommendationReason && <p><strong>Рекомендуем:</strong> {route.recommendationReason}</p>}
          </div>
          {(route.warnings.length > 0 || barriers.length > 0 || unknown.length > 0) && (
            <div className="v3-warning">
              <h2><TriangleAlert aria-hidden="true" /> Внимание</h2>
              <ul>{[...new Set([...route.warnings, ...barriers.map((item) => item.description)])].filter((warning) => !barriers.some((item) => item.description !== warning && item.description.startsWith(warning))).map((warning) => <li key={warning}>{warning}</li>)}
              {unknown.map((item) => <li key={item.id}>{item.description}</li>)}</ul>
            </div>
          )}
          <Button className="critical" onClick={() => start(route.id)}>Начать демомаршрут <ArrowRight aria-hidden="true" /></Button>
          <Button id="preview-steps" variant="secondary" onClick={() => details.open("steps")}>Шаги и подробности</Button>
          {alternate?.map((candidate) => (
            <Button key={candidate.id} id={`alternate-${candidate.id}`} variant="secondary" onClick={() => { setSaveStatus(""); go(`/route/${candidate.id}`, true); }}>
              Другой вариант · {candidate.name} · {candidate.distanceM} м · {candidate.durationMin} мин
            </Button>
          ))}
          <Button variant="quiet" onClick={() => setSaveStatus(`${saved ? "Маршрут убран из избранного." : "Маршрут добавлен в избранное."}${store.toggleRoute(route.id) ? "" : " Только в текущем сеансе."}`)}>
            {saved ? "Убрать маршрут из избранного" : "Добавить маршрут в избранное"}
          </Button>
          <p className="v3-app-status" role="status">{saveStatus}</p>
        </> : <Button onClick={() => go("/search")}>К поиску</Button>}
        <DemoNotice />
      </div>
    );
  }
  return (
    <>
      <AppHeader title={route?.name ?? "Маршрут не найден"} onBack={back} />
      {route && (
        <>
          <p>
            {destination?.name} · {route.distanceM} м · около{" "}
            {route.durationMin} мин
          </p>
          <p>
            {statusLabels[route.surveyStatus]} ·{" "}
            {freshnessLabels[route.freshness]}
            {route.checkedAt && ` · ${route.checkedAt}`}
          </p>
          <p>Старт: {route.originLabel}</p>
          <h2>Описание пути</h2>
          <ol className="step-list">
            {steps.map((s) => (
              <li key={s.id}>
                {store.settings.detailLevel === "short"
                  ? s.instructionShort
                  : store.settings.detailLevel === "detailed"
                    ? s.instructionDetailed
                    : s.instructionStandard}{" "}
                {s.landmark && (
                  <span className="muted">Ориентир: {s.landmark}.</span>
                )}
              </li>
            ))}
          </ol>
          {route.entranceDescription && (
            <p>
              <strong>Вход:</strong> {route.entranceDescription}
            </p>
          )}
          {barriers.length > 0 && (
            <section>
              <h2>Отмеченные препятствия</h2>
              <ul>
                {barriers.map((o) => (
                  <li key={o.id}>{describe(o)}</li>
                ))}
              </ul>
            </section>
          )}
          {facts.length > 0 && (
            <section>
              <h2>Что известно</h2>
              <ul>
                {facts.map((o) => (
                  <li key={o.id}>{describe(o)}</li>
                ))}
              </ul>
            </section>
          )}
          {unknown.length > 0 && (
            <section>
              <h2>Информация не обследована</h2>
              <ul>
                {unknown.map((o) => (
                  <li key={o.id}>{describe(o)}</li>
                ))}
              </ul>
            </section>
          )}
          <SpeechControls label="Озвучить маршрут" resetKey={route.id} text={`${barriers.map(o => `Предупреждение: ${o.description}.`).join(" ")} ${steps.map(s => s.instructionStandard).join(" ")}`} />
          <div className="stack">
            <Button className="full" onClick={() => start(route.id)}>
              Начать демонавигацию
            </Button>
            <Button
              variant="secondary"
              onClick={() => store.toggleRoute(route.id)}
            >
              {store.favoriteRouteIds.includes(route.id)
                ? "Удалить маршрут из избранного"
                : "Сохранить маршрут"}
            </Button>
            <Button
              variant="quiet"
              onClick={() => go(`/place/${route.destinationId}`)}
            >
              Другие варианты
            </Button>
          </div>
        </>
      )}
      <DemoNotice />
    </>
  );
}
