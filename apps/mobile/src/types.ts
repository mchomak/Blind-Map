export type Place = {
  id: string;
  name: string;
  address: string;
  category: string;
  keywords: string[];
  entrance?: string | null;
};
export type Step = {
  id: string;
  short: string;
  standard: string;
  detailed: string;
  landmark: string;
  distanceM: number;
  warnings: string[];
  requiresConfirmation: boolean;
  geometry: { type: "LineString"; coordinates: [number, number][] };
};
export type Route = {
  id: string;
  versionId: string;
  name: string;
  originLabel: string;
  destinationId: string;
  distanceM: number;
  durationMin: number;
  checkedAt: string;
  validUntil: string;
  isTest: boolean;
  warnings: string[];
  entrance: string;
  reason?: string | null;
  steps: Step[];
};
export type Settings = {
  profile: "map" | "text";
  theme: "dark" | "light" | "contrast";
  detailLevel: "short" | "standard" | "detailed";
  textScale: "normal" | "large" | "huge";
};
