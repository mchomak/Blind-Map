import React, { createContext, useContext } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Polyline, Circle } from "react-native-svg";
import type { Route, Settings } from "./types";
const palettes = {
  dark: {
    bg: "#102238",
    surface: "#1d344c",
    text: "#ffffff",
    primary: "#ffe34c",
    muted: "#d0dbe7",
    error: "#ffc5c5",
  },
  light: {
    bg: "#f4f6f7",
    surface: "#ffffff",
    text: "#102238",
    primary: "#ffe34c",
    muted: "#43586b",
    error: "#8a2020",
  },
  contrast: {
    bg: "#000000",
    surface: "#000000",
    text: "#ffffff",
    primary: "#ffe34c",
    muted: "#ffffff",
    error: "#ffc5c5",
  },
};
const Context = createContext<Settings>({
  profile: "map",
  theme: "dark",
  detailLevel: "standard",
  textScale: "normal",
});
export const UIProvider = Context.Provider;
export const useColors = () => palettes[useContext(Context).theme];
export const useTextScale = () =>
  ({ normal: 1, large: 1.2, huge: 2 })[useContext(Context).textScale];
export function Txt({
  children,
  heading = false,
}: {
  children: React.ReactNode;
  heading?: boolean;
}) {
  const s = useContext(Context);
  const c = useColors();
  const scale = { normal: 1, large: 1.2, huge: 2 }[s.textScale];
  return (
    <Text
      accessibilityRole={heading ? "header" : undefined}
      style={{
        color: c.text,
        fontFamily: heading ? "GolosText_700Bold" : "GolosText_400Regular",
        fontSize: (heading ? 26 : 18) * scale,
        lineHeight: (heading ? 33 : 27) * scale,
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Button({
  title,
  onPress,
  disabled = false,
  secondary = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const c = useColors();
  const s = useContext(Context);
  const scale = { normal: 1, large: 1.2, huge: 2 }[s.textScale];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 56,
        justifyContent: "center",
        alignItems: "center",
        padding: 14,
        borderRadius: 12,
        borderWidth: secondary ? 1 : 0,
        borderColor: c.muted,
        backgroundColor: secondary ? c.surface : c.primary,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      })}
    >
      <Text
        style={{
          fontFamily: "GolosText_700Bold",
          fontSize: 18 * scale,
          lineHeight: 25 * scale,
          color: secondary ? c.text : "#101820",
          textAlign: "center",
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Scheme({ route, index }: { route: Route; index: number }) {
  const c = useColors();
  const pts = route.steps.flatMap((s) => s.geometry.coordinates);
  if (pts.length < 2)
    return <Txt>Схема недоступна. Ориентируйтесь по текстовым шагам.</Txt>;
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs),
    minY = Math.min(...ys),
    dx = Math.max(...xs) - minX || 1,
    dy = Math.max(...ys) - minY || 1;
  const point = (p: [number, number]) =>
    `${20 + ((p[0] - minX) / dx) * 260},${180 - ((p[1] - minY) / dy) * 160}`;
  const marker =
    route.steps[Math.min(index, route.steps.length - 1)]?.geometry
      .coordinates[0];
  return (
    <View
      accessible
      accessibilityLabel={`Схема маршрута. Текущий шаг ${index + 1} из ${route.steps.length}`}
      style={{ backgroundColor: c.surface, borderRadius: 12, padding: 8 }}
    >
      <Svg height={200} viewBox="0 0 300 200">
        <Polyline
          points={pts.map(point).join(" ")}
          fill="none"
          stroke={c.primary}
          strokeWidth="6"
        />
        {marker && (
          <Circle
            cx={Number(point(marker).split(",")[0])}
            cy={Number(point(marker).split(",")[1])}
            r="9"
            fill={c.text}
          />
        )}
      </Svg>
    </View>
  );
}
