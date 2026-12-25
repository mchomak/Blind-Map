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
import { initialSearch, ProfilePicker, profiles, Test1Home, Test1Search } from "./screens/Test1Discovery";
import "./screens/screens.css";
import "./styles/test-1.css";

const pathNow = () => window.location.hash.slice(1) || "/";
const test1 = /^\/test_1\/?$/.test(window.location.pathname);
function AppContent() {
  const store = useStore();
  const [path, setPath] = useState(() => guardedPath(pathNow(), null));
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | undefined>();
  const [surveyed, setSurveyed] = useState(false);
  const [where, setWhere] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [search, setSearch] = useState(initialSearch);
  const [recent, setRecent] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const profile = store.settings.profile;
  const picking = test1 && (!profile || path === "/profile");
  const snapshots = useRef(new Map<string, { id: string; scroll: number }>());
  const returning = useRef(false);
  const lastPath = useRef(path);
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
      lastPath.current = next;
      setPath(next);
      setShowAlternatives(false);
      const snapshot = returning.current ? snapshots.current.get(next) : undefined;
      returning.current = false;
      requestAnimationFrame(() => {
        const control = snapshot && document.getElementById(snapshot.id);
        if (control) {
          window.scrollTo(0, snapshot.scroll);
          control.focus({ preventScroll: true });
          return;
        }
        const heading = mainRef.current?.querySelector<HTMLElement>("h1");
        heading?.setAttribute("tabindex", "-1");
        window.scrollTo(0, 0);
        heading?.focus({ preventScroll: true });
      });
    };
    const onPop = () => {
      if (test1 && lastPath.current !== pathNow()) returning.current = true;
    };
    update();
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = store.settings.theme;
    document.documentElement.dataset.scale = store.settings.textScale;
  }, [store.settings.theme, store.settings.textScale]);
  const go = (to: string, replace = false) => {
    if (test1) {
      if (pathNow() === to) return;
      const id = document.activeElement?.id;
      if (id) snapshots.current.set(path, { id, scroll: window.scrollY });
      if (replace) window.history.replaceState(window.history.state, "", `#${to}`);
      else window.history.pushState({ doyduBack: true }, "", `#${to}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      return;
    }
    window.location.hash = to;
  };
  const back = (fallback: string) => {
    if (test1) {
      if (window.history.state?.doyduBack) {
        returning.current = true;
        window.history.back();
      } else go(fallback);
      return;
    }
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
  const openPlace = (id: string) => {
    setRecent((previous) => [id, ...previous.filter((item) => item !== id)].slice(0, 8));
    const available = routesForPlace(id);
    const direct = recommendedRoute(id) ?? (available.length === 1 ? available[0] : undefined);
    go(direct ? `/route/${direct.id}` : `/place/${id}`);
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
  const placeCard = (place: (typeof places)[number]) => test1 ? (
    <article className="v3-place" key={place.id}>
      <button id={`open-${place.id}`} className="v3-place-open" onClick={() => openPlace(place.id)}>
        <span><strong>{place.name}</strong><small>{place.demoAddress} · {place.distanceM} м</small>
        <small>{routesForPlace(place.id).some((item) => ["L2", "L3"].includes(item.surveyStatus)) ? "Есть обследованный маршрут" : "Нет обследованного маршрута"}</small></span>
        <ArrowRight aria-hidden="true" />
      </button>
      <Button variant="quiet" aria-label={`${store.favoritePlaceIds.includes(place.id) ? "Убрать" : "Сохранить"} место ${place.name}`} onClick={(event) => {
        const removing = store.favoritePlaceIds.includes(place.id);
        const next = event.currentTarget.closest("article")?.nextElementSibling?.querySelector("button");
        const persisted = store.togglePlace(place.id);
        setStatus(`${removing ? "Место убрано из избранного." : "Место добавлено в избранное."}${persisted ? "" : " Только в текущем сеансе."}`);
        if (path === "/favorites") requestAnimationFrame(() => (next ?? document.getElementById("favorite-places"))?.focus());
      }}>{store.favoritePlaceIds.includes(place.id) ? "Убрать место" : "Сохранить место"}</Button>
    </article>
  ) : (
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
  if (picking) {
    content = <ProfilePicker back={profile ? () => back("/settings") : undefined} choose={(value) => {
      store.setSettings({ profile: value });
      if (profile) back("/settings");
      else if (path !== "/") go("/");
      else requestAnimationFrame(() => {
        const heading = mainRef.current?.querySelector("h1");
        heading?.setAttribute("tabindex", "-1");
        heading?.focus();
      });
    }} />;
  } else if (test1 && profile && path === "/") {
    content = <Test1Home profile={profile} go={(to) => {
      if (to === "/search") setSearch(initialSearch);
      go(to);
    }} open={openPlace} />;
  } else if (test1 && (path === "/search" || path === "/categories")) {
    content = <Test1Search state={search} update={(patch) => setSearch((previous) => ({ ...previous, ...patch }))} history={recent} clearHistory={() => { setRecent([]); setStatus("История очищена."); }} back={() => back("/")} renderPlace={placeCard}
      categoryScreen={path === "/categories" ? { choose: (category) => {
        setSearch({ ...initialSearch, category });
        go("/search", true);
      } } : undefined} />;
  } else if (test1 && path === "/position") {
    content = <div className="stack"><AppHeader title="Где я?" onBack={() => back("/")} showBackLabel /><div className="surface"><h2>Условная позиция</h2><p>Демонстрационная площадь, у Лесной улицы.</p></div><p>Эта точка используется для показа каталога и маршрутов.</p><Button onClick={() => back("/")}>Вернуться на главную</Button><DemoNotice /></div>;
  } else if (path === "/" || path === "/search") {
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
              <span>Дойду</span>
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
          showBackLabel={test1}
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
                    <p>{test1 ? "В демо нет маршрута к этому месту." : "Маршрутов пока нет."}</p>
                    {test1 && <Button variant="secondary" onClick={() => {
                      setStatus(store.togglePlace(place.id) ? "Избранное обновлено." : "Избранное обновлено только в текущем сеансе.");
                    }}>{store.favoritePlaceIds.includes(place.id) ? "Убрать место из избранного" : "Сохранить место"}</Button>}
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
        isTest1={test1}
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
    content = <Navigation key={navigationMatch[1]} routeId={navigationMatch[1]} profile={test1 ? profile : undefined} />;
  else if (path === "/survey") content = <Survey isTest1={test1} />;
  else if (path === "/favorites")
    content = (
      <>
        <AppHeader title="Избранное" />
        <h2 id="favorite-places" tabIndex={-1}>Места</h2>
        {store.favoritePlaceIds.length ? (
          places
            .filter((p) => store.favoritePlaceIds.includes(p.id))
            .map(placeCard)
        ) : (
          <p>Пока нет сохранённых мест.</p>
        )}
        <h2 id="favorite-routes" tabIndex={-1}>Маршруты</h2>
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
                  <Button id={`favorite-${r.id}`} onClick={() => go(`/route/${r.id}`)}>
                    Посмотреть маршрут
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={(event) => {
                      const next = event.currentTarget.closest("article")?.nextElementSibling?.querySelector("button");
                      const persisted = store.toggleRoute(r.id);
                      if (test1) {
                        setStatus(persisted ? "Маршрут убран из избранного." : "Маршрут убран только в текущем сеансе.");
                        requestAnimationFrame(() => (next ?? document.getElementById("favorite-routes"))?.focus());
                      }
                    }}
                  >
                    Удалить маршрут
                  </Button>
                </div>
              </article>
            ))
        ) : (
          <p>Пока нет маршрутов.</p>
        )}
        {test1 && !store.favoritePlaceIds.length && !store.favoriteRouteIds.length && <Button onClick={() => go("/search")}>Найти место</Button>}
      </>
    );
  else if (path === "/settings")
    content = (
      <>
        <AppHeader title="Настройки" />
        <div className="settings-form">
          {test1 && profile && <div className="surface"><p>Режим: {profiles[profile]}</p><Button id="change-profile" variant="secondary" onClick={() => go("/profile")}>Изменить режим</Button></div>}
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
                Удалить {test1 ? "выбранный режим, " : ""}настройки, избранное,
                отчёты и обследования на этом устройстве?
              </p>
              <div className="row">
                <Button
                  variant="danger"
                  onClick={() => {
                    const reset = store.reset();
                    if (!test1 || reset) {
                      setConfirmReset(false);
                      if (test1) {
                        setRecent([]);
                        setSearch(initialSearch);
                        setStatus("");
                        go("/");
                      }
                    } else setStatus("Не удалось удалить данные на устройстве.");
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
        {test1 && <Button variant="secondary" onClick={() => go("/search")}>К поиску</Button>}
      </>
    );
  if (import.meta.env.DEV && path === "/styleguide") return <Styleguide />;
  return (
    <div className={test1 ? "shell test-1" : "shell"} data-profile={test1 ? profile : undefined}>
      <main ref={mainRef}>
        {test1 && <p className="v3-app-status" role="status">{status}</p>}
        {!store.storageAvailable && (
          <p role="status" className="storage-warning">
            Локальное хранилище недоступно. Изменения могут не сохраниться.
          </p>
        )}
        {content}
      </main>
      {!navigationMatch && (!test1 || (["/", "/favorites", "/settings"].includes(path) && !picking)) && <BottomNav active={active} />}
    </div>
  );
}
export default function App() {
  return (
    <StoreProvider cacheKey={test1 ? "mbb:prototype:test_1" : undefined}>
      <AppContent />
    </StoreProvider>
  );
}

