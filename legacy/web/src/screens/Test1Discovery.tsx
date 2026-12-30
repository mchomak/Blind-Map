import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Map, MapPin, Route, Search, Text } from "lucide-react";
import { AppHeader, Button, DemoNotice } from "../components/ui";
import { categoryLabels, places, searchPlaces, type Category } from "../data";
import type { AccessibilitySettings } from "../types";

export const profiles = {
  map: "Карта и крупные ориентиры",
  text: "Текст и экранный диктор",
} as const;
export type Profile = NonNullable<AccessibilitySettings["profile"]>;

export function ProfilePicker({ choose, back }: { choose: (profile: Profile) => void; back?: () => void }) {
  return (
    <div className="stack">
      <Brand />
      <AppHeader title="Как вам удобнее?" onBack={back} showBackLabel />
      <p>Выберите, как получать подсказки о маршруте. Режим можно поменять в настройках.</p>
      <div className="stack">
        <Button className="profile-option" onClick={() => choose("map")}>
          <Map aria-hidden="true" />
          <span>{profiles.map}<small>Крупные указания и контрастная схема по запросу</small></span>
          <ArrowRight aria-hidden="true" />
        </Button>
        <Button variant="secondary" className="profile-option" onClick={() => choose("text")}>
          <Text aria-hidden="true" />
          <span>{profiles.text}<small>Инструкции и действия в порядке чтения</small></span>
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
      <p>В обоих режимах работают системное увеличение и экранный диктор.</p>
      <DemoNotice />
    </div>
  );
}

function Brand() {
  return (
    <header className="brand">
      <div className="brand-mark" aria-hidden="true"><Route size={23} /></div>
      <span>Дойду</span>
    </header>
  );
}

export function Test1Home({ profile, go, open }: {
  profile: Profile;
  go: (path: string) => void;
  open: (id: string) => void;
}) {
  const position = <Button id="home-position" variant="secondary" onClick={() => go("/position")}><MapPin aria-hidden="true" /> Где я?</Button>;
  const categories = <Button id="home-categories" variant="secondary" onClick={() => go("/categories")}>Категории мест</Button>;
  return (
    <div className="stack discovery">
      <Brand />
      <h1>Куда идём?</h1>
      <Button id="home-search" className="discovery-search" onClick={() => go("/search")}>
        <Search aria-hidden="true" /> Поиск места <ArrowRight aria-hidden="true" />
      </Button>
      {profile === "text" && position}
      {profile === "text" && categories}
      <section aria-labelledby="quick-places">
        <h2 id="quick-places">Быстрые места</h2>
        <div className="quick-list">
          {places.slice(0, 2).map((place) => (
            <button key={place.id} id={`quick-${place.id}`} onClick={() => open(place.id)}>
              <span><strong>{place.name}</strong>{profile === "map" && <small>{place.distanceM} м · {place.demoAddress}</small>}</span>
              <ArrowRight aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>
      {profile === "map" && position}
      {profile === "map" && categories}
      <Button id="home-profile" variant="quiet" onClick={() => go("/profile")}>Пройти настройку заново</Button>
      <DemoNotice />
    </div>
  );
}

type SearchState = { query: string; category?: Category; surveyed: boolean; tab: "categories" | "history" };
export const initialSearch: SearchState = { query: "", surveyed: false, tab: "categories" };

function CategoryList({ current, choose }: { current?: Category; choose: (id?: Category) => void }) {
  return (
    <div className="v3-categories">
      <Button variant="secondary" aria-pressed={!current} onClick={() => choose()}>Все категории</Button>
      {(Object.keys(categoryLabels) as Category[]).map((id) => (
        <Button key={id} variant="secondary" aria-pressed={current === id} onClick={() => choose(id)}>{categoryLabels[id]}</Button>
      ))}
    </div>
  );
}

export function Test1Search({ state, update, categoryScreen, history, clearHistory, back, renderPlace }: {
  state: SearchState;
  update: (patch: Partial<SearchState>) => void;
  categoryScreen?: { choose: (id?: Category) => void };
  history: string[];
  clearHistory: () => void;
  back: () => void;
  renderPlace: (place: typeof places[number]) => ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const { tab, query, category, surveyed } = state;
  const results = searchPlaces(query, category, surveyed);
  const showResults = tab === "categories" && Boolean(query.trim() || category || surveyed);
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAnnouncement(showResults ? `Найдено: ${results.length}` : "");
    }, 360);
    return () => window.clearTimeout(timer);
  }, [query, category, surveyed, showResults, results.length]);
  const clear = () => {
    update({ query: "" });
    input.current?.focus();
  };
  if (categoryScreen) {
    return <div className="stack"><AppHeader title="Категории мест" onBack={back} showBackLabel /><CategoryList current={category} choose={categoryScreen.choose} /></div>;
  }
  return (
    <div className="stack discovery">
      <AppHeader title="Поиск места" onBack={back} showBackLabel />
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        update({ tab: "categories" });
        input.current?.blur();
        requestAnimationFrame(() => resultsHeading.current?.focus());
      }}>
        <label htmlFor="v3-search">Название или адрес</label>
        <input ref={input} id="v3-search" type="search" enterKeyHint="search" placeholder="Например, Берёзка" value={query} onChange={(event) => update({ query: event.target.value, tab: "categories" })} />
        {query && <Button variant="quiet" type="button" onClick={clear}>Очистить текст</Button>}
      </form>
      <div className="v3-tabs" role="tablist" aria-label="Поиск по каталогу">
        {(["categories", "history"] as const).map((id, index) => (
          <button key={id} ref={(element) => { tabs.current[index] = element; }} id={`search-tab-${id}`} role="tab" className="button button--secondary" tabIndex={tab === id ? 0 : -1} aria-selected={tab === id} aria-controls={`search-panel-${id}`} onClick={() => update({ tab: id })}
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - index;
              update({ tab: next === 0 ? "categories" : "history" });
              tabs.current[next]?.focus();
            }}>
            {id === "categories" ? "Категории" : "История"}
          </button>
        ))}
      </div>
      <div className="stack" role="tabpanel" id="search-panel-categories" aria-labelledby="search-tab-categories" hidden={tab !== "categories"}>
        {tab === "categories" && !showResults && <CategoryList current={category} choose={(id) => update({ category: id })} />}
        {category && <div className="row"><strong>{categoryLabels[category]}</strong><Button variant="quiet" onClick={() => update({ category: undefined })}>Все категории</Button></div>}
        <label className="v3-check"><input type="checkbox" checked={surveyed} onChange={(event) => update({ surveyed: event.target.checked })} /> Только обследованные</label>
        <span className="v3-sr-only" role="status">{announcement}</span>
        {showResults && (
          <section>
            <h2 ref={resultsHeading} tabIndex={-1}>{results.length ? `Найдено: ${results.length}` : "Ничего не найдено"}</h2>
            {results.length ? results.map(renderPlace) : <Button variant="secondary" onClick={() => input.current?.focus()}>Изменить запрос</Button>}
          </section>
        )}
      </div>
      <div className="stack" role="tabpanel" id="search-panel-history" aria-labelledby="search-tab-history" hidden={tab !== "history"}>
        <h2 tabIndex={-1} id="v3-history-heading">Недавно открытые места</h2>
        {tab === "history" && (history.length ? (
          <>
            {history.flatMap((id) => places.filter((place) => place.id === id)).map(renderPlace)}
            <Button variant="quiet" onClick={() => { clearHistory(); document.getElementById("v3-history-heading")?.focus(); }}>Очистить историю</Button>
          </>
        ) : <p>Здесь будут недавно открытые места.</p>)}
      </div>
    </div>
  );
}
