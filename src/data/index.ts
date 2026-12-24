import type { Place, Route, RouteStep, Observation, Category } from "../types";
export type * from "../types";
export const categoryLabels: Record<Category, string> = {
  health: "Поликлиники и больницы",
  services: "МФЦ",
  transport: "Транспорт",
  park: "Парки",
  shop: "Магазины",
};
export const statusLabels = {
  L0: "Не обследовано",
  L1: "Кандидат — нужна проверка",
  L2: "Подтверждено по материалам",
  L3: "Очная проверка",
} as const;
export const freshnessLabels = {
  current: "Актуально по правилам демо",
  stale: "Требуется актуализация",
  unknown: "Свежесть неизвестна",
} as const;
export const places: Place[] = [
  {
    id: "clinic",
    name: "Поликлиника «Берёзка»",
    category: "health",
    demoAddress: "ул. Берёзовая, 12",
    keywords: ["врач", "больница"],
    distanceM: 600,
    entranceDescription: "Вход со стороны площади.",
  },
  {
    id: "mfc",
    name: "МФЦ «Центральный»",
    category: "services",
    demoAddress: "ул. Лесная, 5",
    keywords: ["документы"],
    distanceM: 400,
  },
  {
    id: "station",
    name: "Остановка «Площадь»",
    category: "transport",
    demoAddress: "площадь Мира, 1",
    keywords: ["автобус"],
    distanceM: 300,
  },
  {
    id: "park",
    name: "Парк «Сосновый»",
    category: "park",
    demoAddress: "ул. Парковая, 2",
    keywords: ["отдых"],
    distanceM: 700,
  },
  {
    id: "shop",
    name: "Магазин «Рядом»",
    category: "shop",
    demoAddress: "ул. Садовая, 8",
    keywords: ["продукты"],
    distanceM: 500,
  },
  {
    id: "hospital",
    name: "Больница «Светлая»",
    category: "health",
    demoAddress: "ул. Светлая, 3",
    keywords: ["поликлиника", "врач"],
    distanceM: 900,
  },
];
const route = (
  id: string,
  destinationId: string,
  name: string,
  distanceM: number,
  durationMin: number,
  surveyStatus: Route["surveyStatus"],
  freshness: Route["freshness"],
  extra: Partial<Route> = {},
): Route => ({
  id,
  destinationId,
  name,
  distanceM,
  durationMin,
  surveyStatus,
  freshness,
  originLabel: "Демонстрационная площадь",
  stepIds: [],
  recommendationEligible: false,
  warnings: [],
  ...extra,
});
export const routes: Route[] = [
  route("clinic-main", "clinic", "Через площадь", 600, 9, "L3", "current", {
    checkedAt: "2026-10-10",
    recommendationEligible: true,
    recommendationReason: "Обследовано больше участков, есть описание входа.",
    entranceDescription: "Вход со стороны площади.",
    warnings: ["Бордюр у перехода", "Временное препятствие у входа"],
  }),
  route("clinic-alt", "clinic", "Через сквер", 700, 11, "L2", "stale", {
    checkedAt: "2024-01-15",
    warnings: ["Данные требуют актуализации"],
  }),
  route("mfc-route", "mfc", "По Лесной улице", 400, 6, "L1", "unknown", {
    warnings: ["Информация требует проверки"],
  }),
];
const descriptions: Record<string, string[]> = {
  "clinic-main": [
    "От площади следуйте к скамейке.",
    "У скамейки поверните направо вдоль здания.",
    "У перехода отмечен бордюр; поверните налево к скверу.",
    "Вдоль сквера двигайтесь к входу; отмечено препятствие.",
    "У фонаря поверните к входу со стороны площади.",
  ],
  "clinic-alt": ["Следуйте вдоль сквера.", "Продолжайте до условного входа."],
  "mfc-route": ["Следуйте вдоль Лесной улицы.", "Найдите вход в МФЦ."],
};
const distances: Record<string, number[]> = {
  "clinic-main": [100, 120, 100, 150, 130],
  "clinic-alt": [350, 350],
  "mfc-route": [200, 200],
};
export const steps: RouteStep[] = routes.flatMap((r) => {
  let remaining = r.distanceM;
  return descriptions[r.id].map((instruction, i) => {
    const segmentDistanceM = distances[r.id][i];
    remaining -= segmentDistanceM;
    const id = `${r.id}-${i + 1}`;
    r.stepIds.push(id);
    return {
      id,
      routeId: r.id,
      order: i + 1,
      instructionShort:
        r.id === "clinic-main"
          ? [
              "К скамейке.",
              "Вдоль здания.",
              "К переходу.",
              "Вдоль сквера.",
              "К входу.",
            ][i]
          : instruction,
      instructionStandard: instruction,
      instructionDetailed: `${instruction} Примерное расстояние участка: ${segmentDistanceM} м.`,
      segmentDistanceM,
      remainingDistanceM: remaining,
      landmark: (r.id === "clinic-main"
        ? ["Скамейка", "Здание", "Переход", "Сквер", "Фонарь"]
        : r.id === "clinic-alt"
          ? ["Сквер", "Вход"]
          : ["Лесная улица", "Вход"])[i],
      barrierIds:
        r.id === "clinic-main" && i === 2
          ? ["curb"]
          : r.id === "clinic-main" && i === 3
            ? ["obstacle"]
            : [],
      schemePoint: { x: [10, 30, 30, 60, 80][i], y: [80, 80, 55, 55, 25][i] },
    };
  });
});
export const surveyCandidates = [
  {
    id: "candidate-curb",
    type: "Бордюр",
    description: "Возможный бордюр",
    source: "Демонстрационный результат ИИ",
    status: "Кандидат — нужна проверка",
  },
  {
    id: "candidate-tile",
    type: "Тактильная плитка",
    description: "Возможная тактильная плитка",
    source: "Демонстрационный результат ИИ",
    status: "Кандидат — нужна проверка",
  },
];
export const observations: Observation[] = [
  {
    id: "tile",
    type: "Тактильная плитка",
    description: "Тактильная плитка у перехода отмечена",
    stepId: "clinic-main-3",
    status: "yes",
    source: "Очное демообследование",
    observedAt: "2026-10-10",
    freshness: "current",
  },
  {
    id: "pavement",
    type: "Поверхность",
    description: "Твёрдое покрытие вдоль здания",
    stepId: "clinic-main-2",
    status: "yes",
    source: "Очное демообследование",
    observedAt: "2026-10-10",
    freshness: "current",
  },
  {
    id: "stairs",
    type: "Ступени",
    description: "На обследованном участке ступени не отмечены",
    stepId: "clinic-main-2",
    status: "no",
    source: "Очное демообследование",
    observedAt: "2026-10-10",
    freshness: "current",
  },
  {
    id: "curb",
    type: "Бордюр",
    description: "Бордюр у перехода",
    stepId: "clinic-main-3",
    status: "yes",
    source: "Очное демообследование",
    observedAt: "2026-10-10",
    freshness: "current",
  },
  {
    id: "obstacle",
    type: "Препятствие",
    description: "Временное препятствие у входа",
    stepId: "clinic-main-4",
    status: "yes",
    source: "Очное демообследование",
    observedAt: "2026-10-10",
    freshness: "current",
  },
  {
    id: "sound",
    type: "Звуковой сигнал",
    description: "Звуковое сопровождение перехода неизвестно",
    stepId: "clinic-main-3",
    status: "unknown",
    source: "Демоданные",
    freshness: "unknown",
  },
  {
    id: "surface",
    type: "Покрытие",
    description: "Покрытие требует повторной проверки",
    stepId: "clinic-alt-1",
    status: "unknown",
    source: "Демоданные",
    observedAt: "2024-01-15",
    freshness: "stale",
  },
];
const normalize = (s: string) =>
  s.toLocaleLowerCase("ru").replace(/ё/g, "е").trim();
export function searchPlaces(
  query: string,
  category?: Category,
  surveyedOnly = false,
): Place[] {
  const q = normalize(query);
  return places.filter(
    (p) =>
      (!category || p.category === category) &&
      (!surveyedOnly ||
        routesForPlace(p.id).some(
          (r) => r.surveyStatus === "L2" || r.surveyStatus === "L3",
        )) &&
      normalize([p.name, p.demoAddress, ...p.keywords].join(" ")).includes(q),
  );
}
export function routesForPlace(id: string): Route[] {
  return routes.filter((r) => r.destinationId === id);
}
export function stepsForRoute(id: string): RouteStep[] {
  return steps
    .filter((s) => s.routeId === id)
    .sort((a, b) => a.order - b.order);
}
export function observationsForStep(id: string): Observation[] {
  return observations.filter((o) => o.stepId === id);
}
export function observationsForRoute(id: string): Observation[] {
  const ids = new Set(stepsForRoute(id).map((s) => s.id));
  return observations.filter((o) => o.stepId && ids.has(o.stepId));
}
export function recommendedRoute(id: string): Route | undefined {
  return routesForPlace(id).find(
    (r) =>
      r.recommendationEligible &&
      !!r.recommendationReason &&
      (r.surveyStatus === "L2" || r.surveyStatus === "L3") &&
      r.freshness === "current",
  );
}
