export type SurveyStatus = "L0" | "L1" | "L2" | "L3";
export type Freshness = "current" | "stale" | "unknown";
export type Category = "health" | "services" | "transport" | "park" | "shop";
export interface Place {
  id: string;
  name: string;
  category: Category;
  demoAddress: string;
  keywords: string[];
  distanceM: number;
  entranceDescription?: string;
}
export interface Route {
  id: string;
  destinationId: string;
  originLabel: string;
  name: string;
  distanceM: number;
  durationMin: number;
  stepIds: string[];
  surveyStatus: SurveyStatus;
  checkedAt?: string;
  freshness: Freshness;
  recommendationReason?: string;
  recommendationEligible: boolean;
  entranceDescription?: string;
  warnings: string[];
}
export interface RouteStep {
  id: string;
  routeId: string;
  order: number;
  instructionShort: string;
  instructionStandard: string;
  instructionDetailed: string;
  segmentDistanceM: number;
  remainingDistanceM: number;
  landmark?: string;
  barrierIds: string[];
  schemePoint: { x: number; y: number };
}
export interface Observation {
  id: string;
  type: string;
  description: string;
  stepId?: string;
  status: "yes" | "no" | "unknown";
  source: string;
  observedAt?: string;
  freshness: Freshness;
}
export interface AccessibilitySettings {
  profile?: "map" | "text";
  theme: "dark" | "light" | "contrast";
  textScale: "normal" | "large" | "huge";
  detailLevel: "short" | "standard" | "detailed";
}
export interface UserReport {
  id: string;
  routeId?: string;
  stepId?: string;
  category?: string;
  text?: string;
  createdAt: string;
  locationLabel: string;
  status: "local-pending";
}
export interface SurveyDemoSession {
  id: string;
  routeId: string;
  stage: string;
  progress: number;
  observations: string[];
  status: "local-pending";
}
