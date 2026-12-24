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

export function RoutePreview({
  route,
  back,
  go,
  start,
}: {
  route?: Route;
  back: () => void;
  go: (path: string) => void;
  start: (id: string) => void;
}) {
  const store = useStore();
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
