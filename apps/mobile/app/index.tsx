import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  findNodeHandle,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Path as SvgPath } from "react-native-svg";
import * as Location from "expo-location";
import * as Speech from "expo-speech";
import {
  useFonts,
  GolosText_400Regular,
  GolosText_700Bold,
} from "@expo-google-fonts/golos-text";
import {
  Button,
  Scheme,
  Txt,
  UIProvider,
  useColors,
  useTextScale,
} from "../src/ui";
import { getPlaces, getRoutes, getRoute } from "../src/api";
import {
  defaults,
  resetAppearance,
  searchPlaces,
  toggleId,
  type LocalData,
} from "../src/model";
import { loadLocal, saveLocal } from "../src/storage";
import type { Place, Route, Settings } from "../src/types";
import Guidance from "../src/guidance";

type Screen =
  | "home"
  | "search"
  | "place"
  | "route"
  | "steps"
  | "favorites"
  | "settings"
  | "profile"
  | "position"
  | "guidance";
export default function App() {
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const focusRef = useRef<React.ElementRef<typeof View>>(null);
  const startGeneration = useRef(0);
  const previewSpeechGeneration = useRef(0);
  const [loaded, fontError] = useFonts({
    GolosText_400Regular,
    GolosText_700Bold,
  });
  const [data, setData] = useState<LocalData>(defaults),
    [ready, setReady] = useState(false),
    [storageError, setStorageError] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]),
    [routes, setRoutes] = useState<Route[]>([]),
    [network, setNetwork] = useState<"loading" | "error" | "ok">("loading");
  const [screen, setScreen] = useState<Screen>("home"),
    [placeId, setPlaceId] = useState(""),
    [routeId, setRouteId] = useState(""),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState(""),
    [historyTab, setHistoryTab] = useState(false),
    [position, setPosition] = useState(""),
    [starting, setStarting] = useState(false);
  const [placeBack, setPlaceBack] = useState<Screen>("search");
  const [routeBack, setRouteBack] = useState<Screen>("place");
  const [startError, setStartError] = useState("");
  const [speechError, setSpeechError] = useState("");
  useEffect(() => {
    loadLocal()
      .then((x) => {
        setData(x);
        if (!x.selectedProfile) setScreen("profile");
      })
      .catch(() => setStorageError(true))
      .finally(() => setReady(true));
  }, []);
  const refresh = useCallback(() => {
    setNetwork("loading");
    Promise.all([getPlaces(), getRoutes()])
      .then(([p, r]) => {
        setPlaces(p);
        setRoutes(r);
        setNetwork("ok");
      })
      .catch(() => setNetwork("error"));
  }, []);
  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);
  const save = (next: LocalData) => {
    setData(next);
    saveLocal(next)
      .then(() => setStorageError(false))
      .catch(() => setStorageError(true));
  };
  const update = (patch: Partial<Settings>) =>
    save({ ...data, settings: { ...data.settings, ...patch } });
  const favorite = (id: string) =>
    save({ ...data, favorites: toggleId(data.favorites, id) });
  const openPlace = (id: string) => {
    setPlaceBack(screen);
    setPlaceId(id);
    save({
      ...data,
      history: [id, ...data.history.filter((x) => x !== id)].slice(0, 10),
    });
    setScreen("place");
  };
  const openRoute = (id: string) => {
    if (screen !== "route") setRouteBack(screen);
    setStarting(false);
    setStartError("");
    setRouteId(id);
    setScreen("route");
  };
  const route = routes.find((r) => r.id === routeId),
    place = places.find((p) => p.id === placeId);
  useEffect(() => {
    if (screen === "guidance" || screen === "home" || screen === "profile")
      return;
    const previous: Partial<Record<Screen, Screen>> = {
      search: "home",
      place: placeBack,
      route: routeBack,
      steps: "route",
      favorites: "home",
      settings: "home",
      position: "home",
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setScreen(previous[screen] || "home");
      return true;
    });
    return () => sub.remove();
  }, [screen, placeBack, routeBack]);
  useEffect(
    () => () => {
      startGeneration.current += 1;
    },
    [screen, routeId],
  );
  useEffect(() => {
    if (screen !== "steps") return;
    const speechGeneration = previewSpeechGeneration;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        speechGeneration.current++;
        void Speech.stop();
      }
    });
    return () => {
      speechGeneration.current++;
      subscription.remove();
      void Speech.stop();
    };
  }, [screen, routeId]);
  useEffect(() => {
    if (!ready || screen === "guidance") return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      if (Platform.OS !== "web") {
        const node = findNodeHandle(focusRef.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [screen, routeId, placeId, ready]);
  const start = async () => {
    if (!route) return;
    const generation = ++startGeneration.current;
    setStartError("");
    setStarting(true);
    try {
      const fresh = await getRoute(route.id);
      if (generation !== startGeneration.current) return;
      if (fresh.versionId !== route.versionId) {
        setRoutes((rs) => rs.map((r) => (r.id === fresh.id ? fresh : r)));
        setStartError(
          "Маршрут обновлён. Просмотрите обновлённые сведения перед началом.",
        );
        return;
      }
      setScreen("guidance");
    } catch {
      if (generation === startGeneration.current)
        setStartError(
          "Не удалось проверить маршрут. Проверьте соединение и повторите попытку.",
        );
    } finally {
      if (generation === startGeneration.current) setStarting(false);
    }
  };
  if (!ready || (!loaded && !fontError))
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#102238",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator color="#ffe34c" />
      </SafeAreaView>
    );
  return (
    <UIProvider value={data.settings}>
      <Shell>
        {screen === "guidance" && route ? (
          <Guidance
            route={route}
            settings={data.settings}
            onExit={() => setScreen("route")}
            onHome={() => setScreen("home")}
            onFavorite={() => favorite(route.id)}
            favorite={data.favorites.includes(route.id)}
          />
        ) : (
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 48 }}
          >
            <View
              ref={focusRef}
              accessible
              accessibilityRole="header"
              style={{ width: 1, height: 1, opacity: 0.01 }}
              accessibilityLabel={
                {
                  home: "Главная",
                  profile: "Выбор режима",
                  search: "Поиск места",
                  place: place?.name || "Место",
                  route: route?.name || "Маршрут",
                  steps: "Шаги и подробности",
                  favorites: "Избранное",
                  settings: "Настройки",
                  position: "Где я?",
                  guidance: "Сопровождение",
                }[screen]
              }
            />
            <Brand />
            {storageError && (
              <Txt>
                Не удалось сохранить данные на устройстве. Изменения доступны
                только в текущем сеансе.
              </Txt>
            )}
            {screen === "profile" && (
              <>
                <Txt heading>Как вам удобнее?</Txt>
                <Txt>
                  Выберите, как получать подсказки о маршруте. Режим можно
                  изменить в настройках.
                </Txt>
                <ProfileOption
                  icon="map-outline"
                  title="Карта и крупные ориентиры"
                  subtitle="Крупные указания и контрастная схема по запросу"
                  primary
                  onPress={() => {
                    save({
                      ...data,
                      settings: { ...data.settings, profile: "map" },
                      selectedProfile: true,
                    });
                    setScreen("home");
                  }}
                />
                <ProfileOption
                  icon="text-box-outline"
                  title="Текст и экранный диктор"
                  subtitle="Инструкции и действия в порядке чтения"
                  onPress={() => {
                    save({
                      ...data,
                      settings: { ...data.settings, profile: "text" },
                      selectedProfile: true,
                    });
                    setScreen("home");
                  }}
                />
                <Txt>
                  В обоих режимах работают системное увеличение и экранный
                  диктор.
                </Txt>
                <Txt>
                  Демонстрация: тестовые маршруты не предназначены для
                  передвижения.
                </Txt>
              </>
            )}
            {screen === "home" && (
              <>
                <Txt heading>Куда идём?</Txt>
                <SearchButton onPress={() => setScreen("search")} />
                <Txt heading>Быстрые места</Txt>
                {network === "ok" && (
                  <QuickPlaces
                    places={[...places]
                      .sort(
                        (a, b) =>
                          Number(routes.some((r) => r.destinationId === b.id)) -
                          Number(routes.some((r) => r.destinationId === a.id)),
                      )
                      .slice(0, 2)}
                    open={openPlace}
                  />
                )}
                <Network state={network} retry={refresh} />
                <Button
                  secondary
                  title="Где я?"
                  onPress={() => setScreen("position")}
                />
                <Button
                  secondary
                  title="Категории мест"
                  onPress={() => {
                    setQuery("");
                    setHistoryTab(false);
                    setScreen("search");
                  }}
                />
                <Button
                  secondary
                  title="Пройти настройку заново"
                  onPress={() => setScreen("profile")}
                />
                <Txt>
                  Демонстрация: тестовые маршруты не предназначены для
                  передвижения.
                </Txt>
                <Notice />
              </>
            )}
            {screen === "search" && (
              <>
                <Back onPress={() => setScreen("home")} />
                <Txt heading>Поиск места</Txt>
                <Txt>Название или адрес</Txt>
                <SearchInput value={query} onChangeText={setQuery} />
                {!!query && (
                  <Button
                    secondary
                    title="Очистить текст"
                    onPress={() => setQuery("")}
                  />
                )}
                <Button
                  secondary
                  title={historyTab ? "Категории" : "История"}
                  onPress={() => setHistoryTab(!historyTab)}
                />
                {historyTab ? (
                  <>
                    <Txt heading>Недавно открытые места</Txt>
                    {data.history.length === 0 && (
                      <Txt>Здесь будут недавно открытые места.</Txt>
                    )}
                    {data.history
                      .flatMap((id) => places.filter((p) => p.id === id))
                      .map((p) => (
                        <PlaceButton key={p.id} place={p} open={openPlace} />
                      ))}
                    <Button
                      secondary
                      title="Очистить историю"
                      onPress={() => save({ ...data, history: [] })}
                    />
                  </>
                ) : (
                  <>
                    <Txt heading>Категории</Txt>
                    <Button
                      secondary
                      title={
                        category
                          ? `Все категории (выбрано: ${category})`
                          : "Все категории"
                      }
                      onPress={() => setCategory("")}
                    />
                    {Array.from(new Set(places.map((p) => p.category))).map(
                      (c) => (
                        <Button
                          key={c}
                          secondary
                          title={c}
                          onPress={() => setCategory(c)}
                        />
                      ),
                    )}
                    <Txt heading>
                      Найдено: {searchPlaces(places, query, category).length}
                    </Txt>
                    {searchPlaces(places, query, category).map((p) => (
                      <PlaceButton key={p.id} place={p} open={openPlace} />
                    ))}
                  </>
                )}
                <Network state={network} retry={refresh} />
              </>
            )}
            {screen === "place" && (
              <>
                <Back onPress={() => setScreen(placeBack)} />
                <Txt heading>{place?.name || "Место недоступно"}</Txt>
                {place && (
                  <>
                    <Txt>{place.address}</Txt>
                    <Txt>{place.category}</Txt>
                    {place.entrance && <Txt>Вход: {place.entrance}</Txt>}
                    <Button
                      secondary
                      title={
                        data.favoritePlaces.includes(place.id)
                          ? "Убрать место из избранного"
                          : "Добавить место в избранное"
                      }
                      onPress={() =>
                        save({
                          ...data,
                          favoritePlaces: toggleId(
                            data.favoritePlaces,
                            place.id,
                          ),
                        })
                      }
                    />
                    <Txt heading>Обследованные маршруты</Txt>
                    {routes
                      .filter((r) => r.destinationId === place.id)
                      .map((r) => (
                        <Button
                          key={r.id}
                          secondary
                          title={`${r.name} · ${r.distanceM} м · ${r.durationMin} мин`}
                          onPress={() => openRoute(r.id)}
                        />
                      ))}
                    {network === "ok" &&
                      !routes.some((r) => r.destinationId === place.id) && (
                        <Txt>Обследованный маршрут пока отсутствует.</Txt>
                      )}
                  </>
                )}
                <Network state={network} retry={refresh} />
              </>
            )}
            {screen === "route" && (
              <>
                <Back onPress={() => setScreen(routeBack)} />
                {route && (
                  <>
                    <Txt heading>{route.name}</Txt>
                    <Card>
                      <Txt>Откуда: {route.originLabel}</Txt>
                      <Txt>
                        {route.distanceM} м · около {route.durationMin} мин
                      </Txt>
                      <Txt>
                        Проверено: {route.checkedAt} · действует до{" "}
                        {route.validUntil}
                      </Txt>
                      {route.reason && <Txt>Рекомендуем: {route.reason}</Txt>}
                    </Card>
                    {route.isTest && (
                      <Txt>
                        Тестовый маршрут. Не использовать для передвижения.
                      </Txt>
                    )}
                    {route.warnings.map((w) => (
                      <Txt key={w}>Внимание: {w}</Txt>
                    ))}
                    <Button
                      title={starting ? "Проверяем маршрут…" : "Начать маршрут"}
                      disabled={starting}
                      onPress={start}
                    />
                    {!!startError && <Txt>{startError}</Txt>}
                    <Button
                      secondary
                      title="Шаги и подробности"
                      onPress={() => setScreen("steps")}
                    />
                    {routes
                      .filter(
                        (r) =>
                          r.destinationId === route.destinationId &&
                          r.id !== route.id,
                      )
                      .map((r) => (
                        <Button
                          key={r.id}
                          secondary
                          title={`Другой вариант · ${r.name} · ${r.distanceM} м`}
                          onPress={() => openRoute(r.id)}
                        />
                      ))}
                    <Button
                      secondary
                      title={
                        data.favorites.includes(route.id)
                          ? "Убрать маршрут из избранного"
                          : "Добавить маршрут в избранное"
                      }
                      onPress={() => favorite(route.id)}
                    />
                  </>
                )}
                <Notice />
              </>
            )}
            {screen === "steps" && route && (
              <>
                <Back onPress={() => setScreen("route")} />
                <Txt heading>Шаги и подробности</Txt>
                {data.settings.profile === "map" && (
                  <Scheme route={route} index={0} />
                )}
                <Txt>{route.name}</Txt>
                {route.steps.map((s, i) => (
                  <Card key={s.id}>
                    <Txt heading>{`Шаг ${i + 1}`}</Txt>
                    <Txt>{s[data.settings.detailLevel]}</Txt>
                    <Txt>Ориентир: {s.landmark}</Txt>
                    {s.warnings.map((w) => (
                      <Txt key={w}>Внимание: {w}</Txt>
                    ))}
                  </Card>
                ))}
                <Txt>Вход: {route.entrance}</Txt>
                <Button
                  secondary
                  title="Озвучить маршрут"
                  onPress={() => {
                    setSpeechError("");
                    const text = [
                      ...route.warnings.map((w) => `Внимание: ${w}`),
                      ...route.steps.flatMap((s) => [
                        ...s.warnings.map((w) => `Внимание: ${w}`),
                        s[data.settings.detailLevel],
                        `Ориентир: ${s.landmark}`,
                      ]),
                    ].join(". ");
                    const generation = ++previewSpeechGeneration.current;
                    void Speech.stop()
                      .then(() => {
                        if (generation === previewSpeechGeneration.current)
                          Speech.speak(text, {
                            language: "ru-RU",
                            onError: () =>
                              setSpeechError(
                                "Не удалось озвучить маршрут. Текст доступен на экране.",
                              ),
                          });
                      })
                      .catch(() =>
                        setSpeechError(
                          "Не удалось озвучить маршрут. Текст доступен на экране.",
                        ),
                      );
                  }}
                />
                <Button
                  secondary
                  title="Остановить озвучивание"
                  onPress={() => {
                    previewSpeechGeneration.current++;
                    void Speech.stop();
                  }}
                />
                {!!speechError && <Txt>{speechError}</Txt>}
                <Button
                  secondary
                  title="Вернуться к маршруту"
                  onPress={() => setScreen("route")}
                />
              </>
            )}
            {screen === "favorites" && (
              <>
                <Back onPress={() => setScreen("home")} />
                <Txt heading>Избранное</Txt>
                <Txt>Места</Txt>
                {data.favoritePlaces
                  .flatMap((id) => places.filter((p) => p.id === id))
                  .map((p) => (
                    <PlaceButton key={p.id} place={p} open={openPlace} />
                  ))}
                <Txt>Маршруты</Txt>
                {data.favorites
                  .flatMap((id) => routes.filter((r) => r.id === id))
                  .map((r) => (
                    <Button
                      key={r.id}
                      secondary
                      title={r.name}
                      onPress={() => {
                        setPlaceId(r.destinationId);
                        openRoute(r.id);
                      }}
                    />
                  ))}
                {!data.favoritePlaces.length && !data.favorites.length && (
                  <Txt>Здесь появятся сохранённые места и маршруты.</Txt>
                )}
                <Network state={network} retry={refresh} />
              </>
            )}
            {screen === "settings" && (
              <>
                <Back onPress={() => setScreen("home")} />
                <Txt heading>Настройки доступности</Txt>
                <Txt>
                  Режим:{" "}
                  {data.settings.profile === "map"
                    ? "карта и ориентиры"
                    : "текст и диктор"}
                </Txt>
                <Button
                  secondary
                  title="Изменить режим"
                  onPress={() => setScreen("profile")}
                />
                <Txt heading>Тема</Txt>
                {(["dark", "light", "contrast"] as const).map((v, i) => (
                  <Button
                    key={v}
                    secondary
                    title={`${["Тёмная", "Светлая", "Контрастная"][i]}${data.settings.theme === v ? " ✓" : ""}`}
                    onPress={() => update({ theme: v })}
                  />
                ))}
                <Txt heading>Размер текста</Txt>
                {(["normal", "large", "huge"] as const).map((v, i) => (
                  <Button
                    key={v}
                    secondary
                    title={`${["Обычный", "Крупный", "Очень крупный"][i]}${data.settings.textScale === v ? " ✓" : ""}`}
                    onPress={() => update({ textScale: v })}
                  />
                ))}
                <Txt heading>Подробность инструкций</Txt>
                {(["short", "standard", "detailed"] as const).map((v, i) => (
                  <Button
                    key={v}
                    secondary
                    title={`${["Кратко", "Обычно", "Подробно"][i]}${data.settings.detailLevel === v ? " ✓" : ""}`}
                    onPress={() => update({ detailLevel: v })}
                  />
                ))}
                <Button
                  secondary
                  title="Сбросить тему, размер и подробность"
                  onPress={() => save(resetAppearance(data))}
                />
                <Button
                  secondary
                  title="Сбросить локальные данные"
                  onPress={() => {
                    if (Platform.OS === "web") {
                      if (
                        globalThis.confirm(
                          "Удалить локальные настройки, избранное и историю? Квитанции сообщений сохранятся.",
                        )
                      ) {
                        save(defaults);
                        setScreen("profile");
                      }
                    } else
                      Alert.alert(
                        "Сбросить данные?",
                        "Локальные настройки, избранное и история будут удалены. Квитанции сообщений сохранятся.",
                        [
                          { text: "Отмена", style: "cancel" },
                          {
                            text: "Сбросить",
                            style: "destructive",
                            onPress: () => {
                              save(defaults);
                              setScreen("profile");
                            },
                          },
                        ],
                      );
                  }}
                />
              </>
            )}
            {screen === "position" && (
              <>
                <Back onPress={() => setScreen("home")} />
                <Txt heading>Где я?</Txt>
                <Txt>
                  Координаты приблизительны и не заменяют ориентиры на
                  местности.
                </Txt>
                <Button
                  title="Определить положение"
                  onPress={async () => {
                    try {
                      const permission =
                        await Location.requestForegroundPermissionsAsync();
                      if (permission.status !== "granted") {
                        setPosition("Доступ к геопозиции не предоставлен.");
                        return;
                      }
                      const p = await Location.getCurrentPositionAsync({});
                      setPosition(
                        `Широта ${p.coords.latitude.toFixed(5)}, долгота ${p.coords.longitude.toFixed(5)}. Точность ${p.coords.accuracy == null ? "неизвестна" : `около ${Math.round(p.coords.accuracy)} м`}`,
                      );
                    } catch {
                      setPosition("Не удалось определить положение.");
                    }
                  }}
                />
                {!!position && <Txt>{position}</Txt>}
              </>
            )}
          </ScrollView>
        )}
        {screen !== "profile" && screen !== "guidance" && (
          <BottomNav screen={screen} go={setScreen} />
        )}
      </Shell>
    </UIProvider>
  );
}
function Shell({ children }: { children: React.ReactNode }) {
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      {children}
    </SafeAreaView>
  );
}
function Brand() {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 8,
      }}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 12,
          backgroundColor: "#ffe34c",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon kind="route" color="#101820" />
      </View>
      <Txt>Дойду</Txt>
    </View>
  );
}
function SearchButton({ onPress }: { onPress: () => void }) {
  const c = useColors();
  const scale = useTextScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Поиск места"
      onPress={onPress}
      style={{
        minHeight: 64,
        backgroundColor: c.primary,
        borderRadius: 12,
        padding: 16,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}
    >
      <Icon kind="search" color="#101820" />
      <Text
        style={{
          fontFamily: "GolosText_700Bold",
          fontSize: 18 * scale,
          color: "#101820",
          flex: 1,
        }}
      >
        Поиск места
      </Text>
      <Icon kind="arrow" color="#101820" />
    </Pressable>
  );
}
function QuickPlaces({
  places,
  open,
}: {
  places: Place[];
  open: (id: string) => void;
}) {
  const c = useColors();
  const scale = useTextScale();
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      {places.map((p, i) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={`${p.name}. ${p.address}`}
          onPress={() => open(p.id)}
          style={{
            minHeight: 72,
            padding: 16,
            borderTopWidth: i ? 1 : 0,
            borderColor: c.muted,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text
              style={{
                fontFamily: "GolosText_700Bold",
                fontSize: 18 * scale,
                color: c.text,
              }}
            >
              {p.name}
            </Text>
            <Text
              style={{
                fontFamily: "GolosText_400Regular",
                fontSize: 15 * scale,
                color: c.muted,
              }}
            >
              {p.address}
            </Text>
          </View>
          <Icon kind="arrow" color={c.text} />
        </Pressable>
      ))}
    </View>
  );
}
function ProfileOption({
  icon,
  title,
  subtitle,
  primary,
  onPress,
}: {
  icon: string;
  title: string;
  subtitle: string;
  primary?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const scale = useTextScale();
  const color = primary ? "#101820" : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      style={{
        minHeight: 104,
        backgroundColor: primary ? c.primary : c.surface,
        borderWidth: primary ? 0 : 1,
        borderColor: c.muted,
        borderRadius: 14,
        padding: 16,
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
      }}
    >
      <Icon kind={icon} color={color} />
      <View style={{ flex: 1, gap: 5 }}>
        <Text
          style={{
            fontFamily: "GolosText_700Bold",
            fontSize: 18 * scale,
            color,
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            fontFamily: "GolosText_400Regular",
            fontSize: 15 * scale,
            color,
          }}
        >
          {subtitle}
        </Text>
      </View>
      <Icon kind="arrow" color={color} />
    </Pressable>
  );
}
function Notice() {
  return (
    <Txt>
      Приложение помогает ориентироваться и не заменяет трость,
      собаку-проводника или навыки самостоятельного передвижения.
    </Txt>
  );
}
function Back({ onPress }: { onPress: () => void }) {
  return <Button secondary title="← Назад" onPress={onPress} />;
}
function Card({ children }: { children: React.ReactNode }) {
  const c = useColors();
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderColor: c.muted,
        borderWidth: 1,
        borderRadius: 12,
        padding: 16,
        gap: 8,
      }}
    >
      {children}
    </View>
  );
}
function PlaceButton({
  place,
  open,
}: {
  place: Place;
  open: (id: string) => void;
}) {
  return (
    <Button
      secondary
      title={`${place.name} · ${place.address} →`}
      onPress={() => open(place.id)}
    />
  );
}
function Network({
  state,
  retry,
}: {
  state: "loading" | "error" | "ok";
  retry: () => void;
}) {
  return state === "loading" ? (
    <Txt>Загрузка каталога…</Txt>
  ) : state === "error" ? (
    <>
      <Txt>Не удалось загрузить каталог. Проверьте соединение.</Txt>
      <Button secondary title="Повторить" onPress={retry} />
    </>
  ) : null;
}
function SearchInput({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (s: string) => void;
}) {
  const c = useColors();
  const scale = useTextScale();
  return (
    <TextInput
      accessibilityLabel="Название или адрес"
      value={value}
      onChangeText={onChangeText}
      placeholder="Например, Берёзка"
      placeholderTextColor={c.muted}
      style={{
        color: c.text,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.muted,
        borderRadius: 12,
        minHeight: 56,
        padding: 14,
        fontSize: 18 * scale,
      }}
    />
  );
}

function Icon({ kind, color }: { kind: string; color: string }) {
  const d =
    kind === "search"
      ? "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M15 15l6 6"
      : kind === "arrow"
        ? "M4 12h16 M14 6l6 6-6 6"
        : kind === "text-box-outline"
          ? "M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h6"
          : kind === "map-outline"
            ? "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16"
            : "M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M7 17h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6";
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      <SvgPath
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function BottomNav({
  screen,
  go,
}: {
  screen: Screen;
  go: (screen: Screen) => void;
}) {
  const c = useColors();
  const scale = useTextScale();
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-around",
        backgroundColor: c.surface,
        borderTopColor: c.muted,
        borderTopWidth: 1,
        paddingVertical: 8,
        flexWrap: "wrap",
      }}
    >
      {(
        [
          ["home", "Главная"],
          ["favorites", "Избранное"],
          ["settings", "Настройки"],
        ] as const
      ).map(([id, label]) => (
        <Pressable
          key={id}
          accessibilityRole="tab"
          accessibilityState={{ selected: screen === id }}
          onPress={() => go(id)}
          style={{
            minHeight: 48,
            minWidth: 90,
            padding: 8,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontFamily: "GolosText_700Bold",
              color: c.text,
              textDecorationLine: screen === id ? "underline" : "none",
              fontSize: 15 * scale,
            }}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
