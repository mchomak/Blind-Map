import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  findNodeHandle,
  AppState,
  Platform,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import * as Location from "expo-location";
import * as Speech from "expo-speech";
import { Button, Txt, Scheme, useColors } from "../ui";
import { API_URL, getRoute } from "../api";
import type { Route, Settings } from "../types";
import { advance, assessFix, initialSession, type Fix } from "./session";
import {
  reportPayload,
  refreshReceipt,
  sendReport,
  type Receipt,
} from "./reports";
import { createReceipt, loadReceipts, saveReceipt } from "./storage";
import { canAutoAdvance, canResumeAuto, isValidThroughUtcDay, isWithdrawnError, showActiveInstruction } from "./policy";
import { AudioMemo } from "./AudioMemo";
import { evaluateTrace, type TraceState } from "./trace";

type Panel =
  | "navigation"
  | "report"
  | "review"
  | "receipts"
  | "finish"
  | "confirmExit"
  | "steps"
  | "position"
  | "landmark"
  | "discard";
const categories = [
  "Перекрытие",
  "Ремонт",
  "Повреждение тротуара",
  "Светофор",
  "Тактильная плитка",
  "Вход",
  "Другое",
];
export default function Guidance({
  route,
  settings,
  onExit,
  onHome,
  onFavorite,
  favorite,
}: {
  route: Route;
  settings: Settings;
  onExit: () => void;
  onHome?: () => void;
  onFavorite: () => void;
  favorite: boolean;
}) {
  const colors = useColors();
  const [session, setSession] = useState(initialSession);
  const [panel, setPanel] = useState<Panel>("navigation");
  const [showScheme, setShowScheme] = useState(settings.profile === "map");
  const [fix, setFix] = useState<Fix | null>(null);
  const [gpsMessage, setGpsMessage] = useState("Геопозиция ещё не проверена.");
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [receiptReturn, setReceiptReturn] = useState<"navigation" | "finish">(
    "navigation",
  );
  const [auto, setAuto] = useState(false);
  const autoRef = useRef(false);
  const pausedRef = useRef(true);
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [tracking, setTracking] = useState(false);
  const [manualReady, setManualReady] = useState(false);
  const [screenReader, setScreenReader] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [simulation, setSimulation] = useState(false);
  const trace = useRef<TraceState>({
    index: 0,
    streak: 0,
    offStreak: 0,
    state: "uncertain",
  });
  const demoTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const gpsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [valid, setValid] = useState(true);
  const generation = useRef(0);
  const subscription = useRef<Location.LocationSubscription | null>(null);
  const inFlight = useRef(false);
  const speechGeneration = useRef(0);
  const step = route.steps[session.index];
  const stop = useCallback(() => {
    generation.current++;
    speechGeneration.current++;
    if (demoTimer.current) clearInterval(demoTimer.current);
    demoTimer.current = null;
    if (gpsTimer.current) clearTimeout(gpsTimer.current);
    gpsTimer.current = null;
    subscription.current?.remove();
    subscription.current = null;
    void Speech.stop();
  }, []);
  const pause = useCallback(() => {
    pausedRef.current = true;
    stop();
    setSimulation(false);
    setSession((s) => ({ ...s, paused: true }));
  }, [stop]);
  useEffect(() => {
    void loadReceipts()
      .then(setReceipts)
      .catch(() => setNotice("Не удалось прочитать квитанции на устройстве."));
    return stop;
  }, [stop]);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled()
      .then(setScreenReader)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "screenReaderChanged",
      setScreenReader,
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        setManualReady(false);
        setTracking(false);
        pause();
        setGpsMessage(
          "Сопровождение приостановлено. После возвращения перепроверьте положение.",
        );
      }
    });
    return () => sub.remove();
  }, [pause]);
  useEffect(() => {
    const id = ++speechGeneration.current;
    if (!step || session.paused || panel !== "navigation" || screenReader) {
      void Speech.stop();
      return;
    }
    const message = [
      ...step.warnings.map((w) => "Предупреждение: " + w),
      step[settings.detailLevel],
    ].join(". ");
    void Speech.stop().then(() => {
      if (id === speechGeneration.current)
        Speech.speak(message, {
          language: "ru-RU",
          rate: speechRate,
          onError: () =>
            setNotice("Речь недоступна. Инструкция доступна текстом."),
        });
    });
    const speechCounter = speechGeneration;
    return () => {
      speechCounter.current++;
      void Speech.stop();
    };
  }, [
    step,
    session.paused,
    panel,
    settings.detailLevel,
    screenReader,
    speechRate,
  ]);
  useEffect(() => {
    pausedRef.current = session.paused;
  }, [session.paused]);
  useEffect(() => {
    autoRef.current = auto;
  }, [auto]);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (Platform.OS !== "web" && screenReader) {
      const handle = findNodeHandle(scroll.current);
      if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
    }
  }, [panel, screenReader]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!valid) { onExit(); return true; }
      if (panel === "report" || panel === "review") setPanel("discard");
      else if (panel === "discard") setPanel("report");
      else if (panel === "receipts") setPanel(receiptReturn);
      else if (panel === "finish") onExit();
      else if (panel === "navigation") {
        pause();
        setPanel("confirmExit");
      } else setPanel("navigation");
      return true;
    });
    return () => sub.remove();
  }, [panel, receiptReturn, onExit, pause, valid]);
  const start = async () => {
    setManualReady(false);
    setTracking(false);
    stop();
    trace.current = {
      index: session.index,
      streak: 0,
      offStreak: 0,
      state: "uncertain",
    };
    const id = ++generation.current;
    setGpsMessage("Проверка версии маршрута и разрешения геопозиции…");
    try {
      const current = await getRoute(route.id);
      if (id !== generation.current) return;
      if (
        current.versionId !== route.versionId ||
        !isValidThroughUtcDay(current.validUntil, Date.now())
      ) {
        setValid(false); setManualReady(false); pause();
        setGpsMessage(
          "Версия маршрута изменилась или срок проверки истёк. Откройте актуальный маршрут.",
        );
        return;
      }
      setValid(true);
      setManualReady(true);
      if (route.isTest) {
        setSession((s) => ({ ...s, paused: false }));
        setGpsMessage(
          "Тестовый маршрут: реальный GPS не связывается с синтетической улицей. Используйте ручное подтверждение.",
        );
        return;
      }
      const permission = await Location.requestForegroundPermissionsAsync();
      if (id !== generation.current) return;
      if (permission.status !== "granted") {
        setGpsMessage(
          "Доступ к геопозиции не предоставлен. Доступно ручное подтверждение.",
        );
        return;
      }
      const watcher = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 3000,
          distanceInterval: 3,
        },
        (position) => {
          if (id !== generation.current) return;
          const next: Fix = {
            ...position.coords,
            timestamp: position.timestamp,
          };
          setFix(next);
          if (gpsTimer.current) clearTimeout(gpsTimer.current);
          gpsTimer.current = setTimeout(() => {
            if (id === generation.current) {
              speechGeneration.current++;
              pausedRef.current = true;
              setTracking(false);
              void Speech.stop();
              setSession((s) => ({ ...s, paused: true }));
              setGpsMessage(
                "Нет свежей геопозиции. Проверьте положение или используйте ручной режим.",
              );
            }
          }, 10000);
          const result = evaluateTrace(
            route.steps,
            trace.current,
            next,
            Date.now(),
          );
          const canAdvance =
            canAutoAdvance(
              process.env.EXPO_PUBLIC_CALIBRATED_AUTO === "true",
              autoRef.current,
              route.isTest,
              pausedRef.current,
            ) &&
            valid &&
            isValidThroughUtcDay(route.validUntil, Date.now());
          const priorIndex = trace.current.index;
          trace.current = canAdvance
            ? result
            : {
                ...result,
                index: priorIndex,
                streak: result.index > priorIndex ? 3 : result.streak,
              };
          setTracking(result.state === "tracking" && trace.current.streak >= 3);
          if (canAdvance && result.index > priorIndex)
            setSession((s) => ({ ...s, index: result.index }));
          if (
            (result.state !== "tracking" && autoRef.current) ||
            result.state === "offRoute"
          ) {
            pausedRef.current = true;
            speechGeneration.current++;
            void Speech.stop();
            setSession((s) => ({ ...s, paused: true }));
          }
          if (result.state === "offRoute") {
            setGpsMessage(
              "Возможно отклонение от маршрута. Остановитесь и проверьте положение; перепрокладка не выполняется.",
            );
            AccessibilityInfo.announceForAccessibility(
              "Возможно отклонение от маршрута. Остановитесь и проверьте положение.",
            );
            return;
          }
          setGpsMessage(
            assessFix(next, Date.now()) === "usable"
              ? `Получена геопозиция, погрешность примерно ${Math.round(next.accuracy!)} м. Положение на маршруте не подтверждено.`
              : "Геопозиция неточна или устарела. Проверьте ориентир вручную.",
          );
        },
      );
      if (id !== generation.current) watcher.remove();
      else subscription.current = watcher;
    } catch (error) {
      if (id === generation.current) {
        if (isWithdrawnError(error)) { setValid(false); setManualReady(false); pause(); return; }
        setGpsMessage(
          "Не удалось проверить маршрут или геопозицию. Сопровождение на паузе; повторите проверку сети.",
        );
        pause();
      }
    }
  };
  const open = (next: Panel) => {
    if (next === "report" || next === "receipts")
      setReceiptReturn(panel === "finish" ? "finish" : "navigation");
    if (next !== "navigation") pause();
    else generation.current++;
    speechGeneration.current++;
    void Speech.stop();
    setPanel(next);
    setNotice("");
  };
  const testPhoneGps = async () => {
    const id = ++generation.current;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (id !== generation.current) return;
      if (!permission.granted) {
        setGpsMessage("Доступ к GPS не предоставлен.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      if (id !== generation.current) return;
      const accuracy = position.coords.accuracy;
      setGpsMessage(
        `Проверка GPS телефона: погрешность ${accuracy === null ? "неизвестна" : Math.round(accuracy) + " м"}. С тестовым маршрутом не связано.`,
      );
    } catch {
      if (id === generation.current) setGpsMessage("GPS телефона недоступен.");
    }
  };
  const simulate = () => {
    if (simulation) {
      pause();
      return;
    }
    if (!route.isTest || session.index >= route.steps.length - 1) return;
    const selected = route.steps[session.index];
    const coords = selected.geometry.coordinates;
    if (coords.length < 2) {
      setNotice("Для симуляции недостаточно геометрии.");
      return;
    }
    pause();
    trace.current = {
      index: session.index,
      streak: 0,
      offStreak: 0,
      state: "uncertain",
    };
    setSimulation(true);
    setSession((s) => ({ ...s, paused: false }));
    let n = 0;
    demoTimer.current = setInterval(() => {
      const fraction = [0.75, 0.85, 0.98][n++];
      const a = coords[0],
        b = coords[coords.length - 1];
      const point = {
        longitude: a[0] + (b[0] - a[0]) * fraction,
        latitude: a[1] + (b[1] - a[1]) * fraction,
        accuracy: 3,
        timestamp: 100000 + n * 3000,
      };
      const result = evaluateTrace(
        route.steps,
        trace.current,
        point,
        point.timestamp,
      );
      trace.current = result;
      setGpsMessage(
        "Синтетическая трасса: " +
          (result.state === "tracking"
            ? "проверка позиции"
            : result.state === "offRoute"
              ? "возможное отклонение"
              : "положение неопределённо"),
      );
      if (result.index !== session.index)
        setSession((s) => ({ ...s, index: result.index }));
      if (n >= 3) {
        if (demoTimer.current) clearInterval(demoTimer.current);
        demoTimer.current = null;
        setSimulation(false);
        setSession((s) => ({ ...s, paused: true }));
        setGpsMessage(
          result.index !== session.index
            ? "Синтетический автопереход выполнен. Нажмите «Проверить и начать» для следующего участка."
            : "Синтетическая трасса завершена без перехода. Проверьте ориентир вручную.",
        );
      }
    }, 1000);
  };
  const submit = async (receipt: Receipt) => {
    setBusy(true);
    try {
      const saved = await sendReport(API_URL, receipt);
      await saveReceipt(saved);
      setReceipts(await loadReceipts());
      setNotice(`Отправлено. Квитанция ${saved.id}, статус: ${saved.status}.`);
      setPanel("receipts");
    } catch {
      setNotice(
        "Нет подтверждения сервера. Сообщение сохранено для повторной отправки с той же квитанцией.",
      );
      setReceipts(await loadReceipts().catch(() => []));
      setPanel("receipts");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const makeReport = async (kind: "barrier" | "confirmed") => {
    if (!step || inFlight.current) return;
    if (kind === "barrier" && !category && !text.trim()) {
      setNotice("Выберите категорию или добавьте описание.");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      const receipt = await createReceipt(
        reportPayload(route.versionId, step.id, kind, category, text),
      );
      setCategory("");
      setText("");
      await submit(receipt);
    } catch {
      setNotice(
        "Не удалось сохранить черновик на устройстве; сообщение не отправлено.",
      );
      inFlight.current = false;
      setBusy(false);
    }
  };
  if (!valid) return <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}><View accessibilityRole="alert"><Txt heading>Маршрут недоступен</Txt><Txt>Версия изменилась, отозвана или срок её проверки истёк. Откройте актуальный маршрут.</Txt></View><Button title="Вернуться к маршруту" onPress={onExit} /></ScrollView>;
  if (!step)
    return (
      <ScrollView>
        <Txt heading>Маршрут не содержит шагов</Txt>
        <Button title="Вернуться" onPress={onExit} />
      </ScrollView>
    );
  const status = (
    <View accessibilityLiveRegion="polite">
      <Txt>{notice}</Txt>
    </View>
  );
  return (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 20, gap: 14 }}
    >
      {panel === "navigation" && (
        <>
          <Txt heading>
            {route.isTest ? "Тестовый маршрут" : "Сопровождение"}
          </Txt>
          <Txt>
            {route.name} · шаг {session.index + 1} из {route.steps.length}
          </Txt>
          {route.isTest && (
            <Txt>
              Синтетические данные. Не используйте для ориентирования на улице.
            </Txt>
          )}
          <Txt>{session.paused ? "На паузе" : "Ручное сопровождение"}</Txt>
          <View accessibilityLiveRegion="polite">
            <Txt>{gpsMessage}</Txt>
          </View>
          {showActiveInstruction(route.isTest, session.paused) && <><Txt heading>Текущий участок · {step.distanceM} м</Txt><Txt>{step[settings.detailLevel]}</Txt></>}
          <Txt>Ориентир: {step.landmark}</Txt>
          {step.warnings.map((warning, i) => (
            <Txt key={i}>Предупреждение: {warning}</Txt>
          ))}
          <Button
            title={session.paused ? "Проверить и начать" : "Пауза"}
            disabled={!valid}
            onPress={session.paused ? () => void start() : pause}
          />
          <Button
            title="Повторить инструкцию"
            disabled={session.paused}
            secondary
            onPress={() => {
              const id = ++speechGeneration.current;
              void Speech.stop().then(() => {
                if (id === speechGeneration.current)
                  Speech.speak(
                    `${step.warnings.join(". ")} ${step[settings.detailLevel]}`,
                    {
                      language: "ru-RU",
                      rate: speechRate,
                      onError: () =>
                        setNotice(
                          "Речь недоступна. Инструкция доступна текстом.",
                        ),
                    },
                  );
              });
            }}
          />
          <Button
            title="Остановить речь"
            secondary
            onPress={() => {
              speechGeneration.current++;
              void Speech.stop();
            }}
          />
          {manualReady && valid && session.paused && !route.isTest && (
            <Button
              title="Продолжить вручную после проверки ориентира"
              onPress={() => {
                if (
                  !valid ||
                  !manualReady ||
                  !isValidThroughUtcDay(route.validUntil, Date.now())
                )
                  return;
                setAuto(false);
                autoRef.current = false;
                pausedRef.current = false;
                setSession((s) => ({ ...s, paused: false }));
                setGpsMessage("Ручной режим: позиция не подтверждена по GPS.");
              }}
            />
          )}
          <Txt>Скорость речи: {speechRate}</Txt>
          <Button
            title="Уменьшить скорость речи"
            secondary
            disabled={speechRate <= 0.8}
            onPress={() =>
              setSpeechRate((r) =>
                Math.max(0.8, Math.round((r - 0.2) * 10) / 10),
              )
            }
          />
          <Button
            title="Увеличить скорость речи"
            secondary
            disabled={speechRate >= 1.2}
            onPress={() =>
              setSpeechRate((r) =>
                Math.min(1.2, Math.round((r + 0.2) * 10) / 10),
              )
            }
          />
          <Button title="Где я?" secondary onPress={() => open("position")} />
          <Button
            title="Описание ориентира"
            secondary
            onPress={() => open("landmark")}
          />
          {settings.profile === "map" && (
            <>
              <Button
                title={showScheme ? "Свернуть схему" : "Развернуть схему"}
                secondary
                onPress={() => setShowScheme(!showScheme)}
              />
              {showScheme && showActiveInstruction(route.isTest, session.paused) && <Scheme route={route} index={session.index} />}
            </>
          )}
          <Button
            title="Весь маршрут"
            secondary
            onPress={() => open("steps")}
          />
          <Button
            title="Сообщить о барьере"
            secondary
            onPress={() => {
              setCategory("");
              setText("");
              open("report");
            }}
          />
          <Button
            title="Мои квитанции"
            secondary
            onPress={() => open("receipts")}
          />
          <Button
            title="Подтверждаю ориентир, следующий шаг"
            disabled={
              session.paused ||
              session.index === route.steps.length - 1 ||
              !valid
            }
            onPress={() => {
              if (
                !valid ||
                !manualReady ||
                !isValidThroughUtcDay(route.validUntil, Date.now())
              )
                return;
              trace.current = {
                index: session.index + 1,
                streak: 0,
                offStreak: 0,
                state: "uncertain",
              };
              setSession((s) => advance(s, route.steps.length, true));
              AccessibilityInfo.announceForAccessibility("Следующий шаг");
            }}
          />
          {session.index === route.steps.length - 1 &&
            !session.paused &&
            valid &&
            manualReady && (
              <Button
                title="Подтверждаю последний ориентир и завершаю"
                onPress={() => {
                  if (
                    !valid ||
                    !manualReady ||
                    !isValidThroughUtcDay(route.validUntil, Date.now())
                  )
                    return;
                  pause();
                  setCompleted(true);
                  open("finish");
                }}
              />
            )}
          {process.env.EXPO_PUBLIC_CALIBRATED_AUTO === "true" &&
            !route.isTest &&
            manualReady &&
            valid && (
              <Button
                title={
                  auto ? "Выключить автопереход" : "Включить автопереход (тест)"
                }
                secondary
                onPress={() => {
                  const next = !auto;
                  setAuto(next);
                  autoRef.current = next;
                }}
              />
            )}
          {auto && session.paused && valid && manualReady && !route.isTest && (
            <Button
              title="Подтверждаю ориентир и включаю автопереход"
              disabled={!tracking}
              onPress={() => {
                const t = trace.current;
                if (
                  canResumeAuto({
                    flag: process.env.EXPO_PUBLIC_CALIBRATED_AUTO === "true",
                    optedIn: autoRef.current,
                    isTest: route.isTest,
                    valid:
                      valid &&
                      manualReady &&
                      isValidThroughUtcDay(route.validUntil, Date.now()),
                    tracking: t.state === "tracking",
                    streak: t.streak,
                    fixTime: t.previous?.timestamp ?? 0,
                    now: Date.now(),
                  })
                ) {
                  pausedRef.current = false;
                  setSession((s) => ({ ...s, paused: false }));
                }
              }}
            />
          )}
          {route.isTest && (
            <Button
              title={
                simulation
                  ? "Остановить синтетическую трассу"
                  : "Воспроизвести синтетическую трассу"
              }
              secondary
              onPress={simulate}
            />
          )}
          <Txt>
            Автопереход требует проверки порогов и полевых испытаний. GPS не
            разрешает переход дороги.
          </Txt>
          <Button
            title="Завершить"
            secondary
            onPress={() => {
              pause();
              open("confirmExit");
            }}
          />
          {status}
        </>
      )}
      {panel === "confirmExit" && (
        <>
          <Txt heading>Завершить маршрут?</Txt>
          <Txt>Завершение не подтверждает прибытие.</Txt>
          <Button
            title="Вернуться к маршруту"
            onPress={() => open("navigation")}
          />
          <Button
            title="Завершить"
            secondary
            onPress={() => {
              setCompleted(false);
              open("finish");
            }}
          />
        </>
      )}
      {panel === "finish" && (
        <>
          <Txt heading>
            {completed ? "Маршрут завершён" : "Маршрут завершён досрочно"}
          </Txt>
          <Txt>
            Шаг {session.index + 1} из {route.steps.length}.{" "}
            {completed && route.entrance}
          </Txt>
          {completed && (
            <Button
              title="Всё соответствует"
              disabled={busy}
              onPress={() => {
                setReceiptReturn("finish");
                void makeReport("confirmed");
              }}
            />
          )}
          <Button
            title="Есть изменения"
            secondary
            onPress={() => open("report")}
          />
          <Button
            title={favorite ? "Убрать из избранного" : "Добавить в избранное"}
            secondary
            onPress={onFavorite}
          />
          <Button title="На главную" onPress={onHome ?? onExit} />
          {status}
        </>
      )}
      {panel === "position" && (
        <>
          <Txt heading>Где я?</Txt>
          <Txt>{gpsMessage}</Txt>
          {route.isTest && (
            <Button
              title="Проверить GPS телефона"
              secondary
              onPress={() => void testPhoneGps()}
            />
          )}
          {fix && !route.isTest && (
            <Txt>
              Последняя точность:{" "}
              {fix.accuracy === null
                ? "неизвестна"
                : `${Math.round(fix.accuracy)} м`}
              . Положение на маршруте не подтверждено.
            </Txt>
          )}
          <Button title="Вернуться" onPress={() => open("navigation")} />
        </>
      )}
      {panel === "landmark" && (
        <>
          <Txt heading>Описание ориентира</Txt>
          <Txt>{step.landmark}</Txt>
          {showActiveInstruction(route.isTest, session.paused) && <Txt>{step.standard}</Txt>}
          <Button title="Вернуться" onPress={() => open("navigation")} />
        </>
      )}
      {panel === "steps" && (
        <>
          <Txt heading>Весь маршрут</Txt>
          {route.steps.map((s, i) => (
            <Txt key={s.id}>
              {i === session.index ? "Текущий шаг. " : ""}
              {i + 1}. {showActiveInstruction(route.isTest, session.paused) ? s.standard : s.landmark}
            </Txt>
          ))}
          <Button title="Вернуться" onPress={() => open("navigation")} />
        </>
      )}
      {panel === "report" && (
        <>
          <Txt heading>Сообщить о барьере</Txt>
          <Txt>
            Остановитесь в удобном месте. Выберите категорию или добавьте
            описание. Для диктовки используйте клавиатуру устройства.
          </Txt>
          <Txt>
            Маршрут {route.name}, шаг {session.index + 1}
          </Txt>
          {categories.map((c) => (
            <Button
              key={c}
              title={`${category === c ? "Выбрано: " : ""}${c}`}
              secondary
              onPress={() => setCategory(category === c ? "" : c)}
            />
          ))}
          <Txt>Описание</Txt>
          <TextInput
            accessibilityLabel="Описание барьера"
            multiline
            value={text}
            onChangeText={setText}
            style={{
              color: colors.text,
              backgroundColor: colors.surface,
              borderColor: colors.text,
              borderWidth: 1,
              padding: 12,
              minHeight: 90,
            }}
          />
          <Button
            title="Проверить сообщение"
            onPress={() => {
              if (!category && !text.trim())
                setNotice("Выберите категорию или добавьте описание.");
              else open("review");
            }}
          />
          <Button title="Отмена" secondary onPress={() => open("discard")} />
          {status}
        </>
      )}
      {panel === "review" && (
        <>
          <Txt heading>Проверка сообщения</Txt>
          <Txt>Категория: {category || "не указана"}</Txt>
          <Txt>Описание: {text || "не указано"}</Txt>
          <Txt>Аудиозаметка остаётся на устройстве и не отправляется.</Txt>
          <Button
            title="Отправить"
            disabled={busy}
            onPress={() => void makeReport("barrier")}
          />
          <Button title="Исправить" secondary onPress={() => open("report")} />
          <Button title="Отмена" secondary onPress={() => open("discard")} />
          {status}
        </>
      )}
      {panel === "discard" && (
        <>
          <Txt heading>Удалить черновик?</Txt>
          <Txt>Категория, описание и аудиозаметка будут удалены.</Txt>
          <Button
            title="Продолжить редактирование"
            onPress={() => open("report")}
          />
          <Button
            title="Удалить и вернуться"
            secondary
            onPress={() => {
              setCategory("");
              setText("");
              open("navigation");
            }}
          />
        </>
      )}
      {(panel === "report" || panel === "review" || panel === "discard") && (
        <AudioMemo />
      )}
      {panel === "receipts" && (
        <>
          <Txt heading>Мои квитанции</Txt>
          {Platform.OS === "web" && (
            <Txt>
              В браузере квитанции хранятся в локальном хранилище этого
              браузера.
            </Txt>
          )}
          {receipts.length === 0 && <Txt>Квитанций пока нет.</Txt>}
          {receipts.map((r) => (
            <View key={r.key} style={{ gap: 8, paddingVertical: 8 }}>
              <Txt>
                {r.id
                  ? `Квитанция ${r.id} · ${r.status}`
                  : "Нет подтверждения отправки"}
              </Txt>
              <Button
                title={r.id ? "Обновить статус" : "Повторить отправку"}
                disabled={busy}
                secondary
                onPress={() => {
                  if (!r.id) {
                    if (!inFlight.current) {
                      inFlight.current = true;
                      void submit(r);
                    }
                    return;
                  }
                  setBusy(true);
                  void refreshReceipt(API_URL, r)
                    .then(async (updated) => {
                      await saveReceipt(updated);
                      setReceipts(await loadReceipts());
                      setNotice("Статус обновлён с сервера.");
                    })
                    .catch(() =>
                      setNotice("Не удалось получить статус с сервера."),
                    )
                    .finally(() => setBusy(false));
                }}
              />
            </View>
          ))}
          {status}
          <Button
            title={
              receiptReturn === "finish"
                ? "Вернуться к завершению"
                : "Вернуться к маршруту"
            }
            onPress={() => open(receiptReturn)}
          />
        </>
      )}
    </ScrollView>
  );
}
