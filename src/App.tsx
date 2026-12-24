/// <reference types="vite/client" />
import { DictationHint } from "./voice/Voice";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bus,
  Heart,
  MapPin,
  Route as RouteIcon,
  ShoppingBag,
  Stethoscope,
  Trees,
  Building2,
} from "lucide-react";
import {
  AppHeader,
  BottomNav,
  Button,
  DemoNotice,
  EmptyState,
  SearchField,
} from "./components/ui";
import {
  categoryLabels,
  freshnessLabels,
  places,
  recommendedRoute,
  routes,
  routesForPlace,
  searchPlaces,
  statusLabels,
  type Category,
} from "./data";
import { StoreProvider, useStore } from "./state/store";
import { Navigation } from "./features/Navigation";
import { Survey } from "./features/Survey";
import Styleguide from "./styleguide/Styleguide";
import { guardedPath } from "./screens/routing";
import { RoutePreview } from "./screens/RoutePreview";
import "./screens/screens.css";

const pathNow = () => window.location.hash.slice(1) || "/";
function AppContent() {
  const store = useStore();
  const [path, setPath] = useState(() => guardedPath(pathNow(), null));
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | undefined>();
  const [surveyed, setSurveyed] = useState(false);
  const [where, setWhere] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const activeRoute = useRef<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const update = () => {
      const raw = pathNow();
      const next = guardedPath(raw, activeRoute.current);
      if (next !== raw) {
        window.location.replace(`#${next}`);
        return;
      }
      if (!next.startsWith("/navigate/")) activeRoute.current = null;
      setPath(next);
      setShowAlternatives(false);
      requestAnimationFrame(() => {
        const heading = mainRef.current?.querySelector<HTMLElement>("h1");
        heading?.setAttribute("tabindex", "-1");
        window.scrollTo(0, 0);
        heading?.focus({ preventScroll: true });
      });
    };
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = store.settings.theme;
    document.documentElement.dataset.scale = store.settings.textScale;
  }, [store.settings.theme, store.settings.textScale]);
  const go = (to: string) => {
    window.location.hash = to;
  };
  const back = (fallback: string) => {
    if (window.history.length > 1) window.history.back();
    else go(fallback);
  };
  const openSearch = (event?: React.FormEvent) => {
    event?.preventDefault();
    go("/search");
  };
  const resetSearch = () => {
    setQuery("");
    setCategory(undefined);
    setSurveyed(false);
  };
  const active =
    path === "/favorites"
      ? "favorites"
      : path === "/settings" || path === "/survey"
        ? "settings"
        : "home";
  const categories = [
    ["health", Stethoscope],
    ["services", Building2],
    ["transport", Bus],
    ["park", Trees],
    ["shop", ShoppingBag],
  ] as const;
  const renderSearch = (home: boolean) => (
    <form className="search-form" onSubmit={openSearch}>
      <SearchField value={query} onChange={setQuery} />
      <Button type="submit" className="full action-arrow">
        Найти маршрут <ArrowRight aria-hidden="true" />
      </Button>
      <DictationHint />
      {!home && (
        <Button type="button" variant="quiet" onClick={resetSearch}>
          Очистить поиск
        </Button>
      )}
    </form>
  );
  const placeCard = (place: (typeof places)[number]) => (
    <article className="place-row" key={place.id}>
      <div>
        <h2>{place.name}</h2>
        <p>
          {place.demoAddress} · {place.distanceM} м
        </p>
        <p className="muted">
          {routesForPlace(place.id).some(
            (r) => r.surveyStatus === "L2" || r.surveyStatus === "L3",
          )
            ? "Обследован"
            : "Нет обследования"}
        </p>
        <Button variant="secondary" onClick={() => go(`/place/${place.id}`)}>
          Выбрать место
        </Button>
      </div>
      <button
        className="favorite"
        aria-label={`${store.favoritePlaceIds.includes(place.id) ? "Удалить" : "Сохранить"} место ${place.name}`}
        onClick={() => store.togglePlace(place.id)}
      >
        <Heart
          aria-hidden="true"
          fill={
            store.favoritePlaceIds.includes(place.id) ? "currentColor" : "none"
          }
        />
      </button>
    </article>
  );
  const routeMatch = /^\/route\/([^/]+)$/.exec(path);
  const placeMatch = /^\/place\/([^/]+)$/.exec(path);
  const navigationMatch = /^\/navigate\/([^/]+)$/.exec(path);
  const route = routeMatch
    ? routes.find((r) => r.id === routeMatch[1])
    : undefined;
  const place = placeMatch
    ? places.find((p) => p.id === placeMatch[1])
    : undefined;
  const recommended = place ? recommendedRoute(place.id) : undefined;
  const routeCard = (item: (typeof routes)[number]) => (
    <article className="route-card" key={item.id}>
      <h2>{item.name}</h2>
      <p>
        {item.distanceM} м · около {item.durationMin} мин
      </p>
      <p>
        {statusLabels[item.surveyStatus]} · {freshnessLabels[item.freshness]}
        {item.checkedAt && ` · ${item.checkedAt}`}
      </p>
      {item.recommendationReason && item.id === recommended?.id && (
        <p>
          <strong>Рекомендуем для демо:</strong> {item.recommendationReason}
        </p>
      )}
      {item.warnings.map((w) => (
        <p key={w}>Внимание: {w}</p>
      ))}
      <Button onClick={() => go(`/route/${item.id}`)}>
        Посмотреть маршрут
      </Button>
    </article>
  );
  let content: React.ReactNode;
  if (path === "/" || path === "/search") {
    const home = path === "/";
    const results = searchPlaces(query, category, surveyed);
    content = (
      <>
        {home ? (
          <>
            <header className="brand">
              <div className="brand-mark" aria-hidden="true">
                <RouteIcon size={23} />
              </div>
              <span>
                Маршрут
                <br />
                без барьеров
              </span>
            </header>
            <div className="locator">
              <span>
                <MapPin size={18} aria-hidden="true" /> Демо · Центральный район
              </span>
              <button onClick={() => setWhere(!where)}>Где я?</button>
            </div>
            {where && (
              <p className="location-detail">
                Условная позиция: площадь Мира, у Лесной улицы, рядом скамейка и
                остановка. GPS не используется.
              </p>
            )}
            <h1 className="home-title" tabIndex={-1}>
              Куда идём?
            </h1>
          </>
        ) : (
          <AppHeader title="Результаты поиска" onBack={() => back("/")} />
        )}
        {renderSearch(home)}
        {home ? (
          <>
            <section className="home-section">
              <h2>Категории</h2>
              <div className="category-grid">
                {categories.map(([id, Icon]) => (
                  <button
                    key={id}
                    aria-label={
                      id === "health" ? "Медицина, поликлиники и больницы" : undefined
                    }
                    onClick={() => {
                      setCategory(id);
                      setQuery("");
                      go("/search");
                    }}
                  >
                    <Icon aria-hidden="true" />
                    <span>
                      {id === "health" ? "Медицина" : categoryLabels[id]}
                    </span>
                  </button>
                ))}
              </div>
            </section>
            <section className="home-section">
              <h2>Быстрый доступ</h2>
              <div className="quick-list">
                {places.slice(0, 2).map((p) => (
                  <button key={p.id} onClick={() => go(`/place/${p.id}`)}>
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {p.demoAddress} · {p.distanceM} м
                      </small>
                    </span>
                    <ArrowRight aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
            <DemoNotice />
          </>
        ) : (
          <>
            <div className="filters">
              <label>
                Категория{" "}
                <select
                  value={category ?? ""}
                  onChange={(e) =>
                    setCategory(
                      (e.target.value || undefined) as Category | undefined,
                    )
                  }
                >
                  <option value="">Все категории</option>
                  {categories.map(([id]) => (
                    <option key={id} value={id}>
                      {categoryLabels[id]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={surveyed}
                  onChange={(e) => setSurveyed(e.target.checked)}
                />{" "}
                Только обследованные маршруты
              </label>
            </div>
            <p aria-live="polite">Найдено: {results.length}</p>
            {results.length ? (
              results.map(placeCard)
            ) : (
              <EmptyState>
                <p>Ничего не найдено. Измените запрос или фильтр.</p>
              </EmptyState>
            )}
          </>
        )}
      </>
    );
  } else if (placeMatch) {
    content = (
      <>
        <AppHeader
          title={place?.name ?? "Место не найдено"}
          onBack={() => back("/search")}
        />
        {place && (
          <>
            <p>{place.demoAddress}</p>
            <p>Старт: демонстрационная площадь</p>
            {recommended ? (
              <>
                {routeCard(recommended)}
                {routesForPlace(place.id).length > 1 && (
                  <>
                    <Button
                      variant="secondary"
                      onClick={() => setShowAlternatives(!showAlternatives)}
                    >
                      {showAlternatives
                        ? "Скрыть другие варианты"
                        : "Показать другие варианты"}
                    </Button>
                    {showAlternatives &&
                      routesForPlace(place.id)
                        .filter((r) => r.id !== recommended.id)
                        .map(routeCard)}
                  </>
                )}
              </>
            ) : (
              <>
                <p>
                  Недостаточно данных для рекомендации. Выберите вариант
                  самостоятельно.
                </p>
                {routesForPlace(place.id).length ? (
                  routesForPlace(place.id).map(routeCard)
                ) : (
                  <EmptyState>
                    <p>Маршрутов пока нет.</p>
                    <Button variant="secondary" onClick={() => go("/search")}>
                      Вернуться к поиску
                    </Button>
                  </EmptyState>
                )}
              </>
            )}
          </>
        )}
        <DemoNotice />
      </>
    );
  } else if (routeMatch) {
    content = (
      <RoutePreview
        route={route}
        back={() => back("/search")}
        go={go}
        start={(id) => {
          activeRoute.current = id;
          go(`/navigate/${id}`);
        }}
      />
    );
  } else if (navigationMatch)
    content = <Navigation routeId={navigationMatch[1]} />;
  else if (path === "/survey") content = <Survey />;
  else if (path === "/favorites")
    content = (
      <>
        <AppHeader title="Избранное" />
        <h2>Места</h2>
        {store.favoritePlaceIds.length ? (
          places
            .filter((p) => store.favoritePlaceIds.includes(p.id))
            .map(placeCard)
        ) : (
          <p>Пока нет сохранённых мест.</p>
        )}
        <h2>Маршруты</h2>
        {store.favoriteRouteIds.length ? (
          routes
            .filter((r) => store.favoriteRouteIds.includes(r.id))
            .map((r) => (
              <article className="route-card" key={r.id}>
                <h3>{r.name}</h3>
                <p>
                  {places.find((p) => p.id === r.destinationId)?.name} ·{" "}
                  {statusLabels[r.surveyStatus]}
                </p>
                <div className="row">
                  <Button onClick={() => go(`/route/${r.id}`)}>
                    Посмотреть маршрут
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => store.toggleRoute(r.id)}
                  >
                    Удалить маршрут
                  </Button>
                </div>
              </article>
            ))
        ) : (
          <p>Пока нет маршрутов.</p>
        )}
      </>
    );
  else if (path === "/settings")
    content = (
      <>
        <AppHeader title="Настройки" />
        <div className="settings-form">
          <label>
            Тема
            <select
              value={store.settings.theme}
              onChange={(e) =>
                store.setSettings({
                  theme: e.target.value as typeof store.settings.theme,
                })
              }
            >
              <option value="dark">Тёмная</option>
              <option value="light">Светлая</option>
              <option value="contrast">Высококонтрастная</option>
            </select>
          </label>
          <label>
            Размер текста
            <select
              value={store.settings.textScale}
              onChange={(e) =>
                store.setSettings({
                  textScale: e.target.value as typeof store.settings.textScale,
                })
              }
            >
              <option value="normal">Системный</option>
              <option value="large">Крупный</option>
              <option value="huge">Очень крупный</option>
            </select>
          </label>
          <label>
            Детализация инструкций
            <select
              value={store.settings.detailLevel}
              onChange={(e) =>
                store.setSettings({
                  detailLevel: e.target
                    .value as typeof store.settings.detailLevel,
                })
              }
            >
              <option value="short">Краткая</option>
              <option value="standard">Стандартная</option>
              <option value="detailed">Подробная</option>
            </select>
          </label>
          <div className="surface">
            <strong>Пример инструкции</strong>
            <p>
              {store.settings.detailLevel === "short"
                ? "К переходу."
                : store.settings.detailLevel === "detailed"
                  ? "Продолжайте вдоль здания до перехода. Примерное расстояние участка: 120 м."
                  : "Продолжайте вдоль здания до перехода."}
            </p>
          </div>
          <a className="settings-link" href="#/survey">
            Обследование маршрута <ArrowRight aria-hidden="true" />
          </a>
          <details>
            <summary>О демонстрации</summary>
            <p>
              Данные вымышлены. Приложение не определяет местоположение и не
              предназначено для реального движения.
            </p>
          </details>
          <Button
            variant="secondary"
            onClick={() =>
              store.setSettings({
                theme: "dark",
                textScale: "normal",
                detailLevel: "standard",
              })
            }
          >
            Сбросить настройки
          </Button>
          <Button variant="danger" onClick={() => setConfirmReset(true)}>
            Сбросить локальные данные
          </Button>
          {confirmReset && (
            <div role="group" aria-label="Подтверждение сброса">
              <p>
                Удалить настройки, избранное, отчёты и обследования на этом
                устройстве?
              </p>
              <div className="row">
                <Button
                  variant="danger"
                  onClick={() => {
                    store.reset();
                    setConfirmReset(false);
                  }}
                >
                  Подтвердить сброс
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setConfirmReset(false)}
                >
                  Отмена
                </Button>
              </div>
            </div>
          )}
        </div>
        <DemoNotice />
      </>
    );
  else
    content = (
      <>
        <AppHeader title="Страница не найдена" />
        <Button onClick={() => go("/")}>На главную</Button>
      </>
    );
  if (import.meta.env.DEV && path === "/styleguide") return <Styleguide />;
  return (
    <div className="shell">
      <main ref={mainRef}>
        {!store.storageAvailable && (
          <p role="status" className="storage-warning">
            Локальное хранилище недоступно. Изменения могут не сохраниться.
          </p>
        )}
        {content}
      </main>
      {!navigationMatch && <BottomNav active={active} />}
    </div>
  );
}
export default function App() {
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
}

