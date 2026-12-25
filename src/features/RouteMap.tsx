import type { RouteStep, Observation } from "../data";

export function RouteMap({ steps, current, warnings }: { steps: RouteStep[]; current: number; warnings: Observation[] }) {
  return (
    <>
      <svg
        viewBox="0 0 320 150"
        role="img"
        aria-label={`Условная схема: шаг ${current + 1} из ${steps.length}, от начала к конечной точке`}
      >
        <polyline
          points={steps
            .map(
              (item) =>
                `${item.schemePoint.x * 3},${item.schemePoint.y * 1.4}`,
            )
            .join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity=".7"
        />
        <rect
          x={steps[0].schemePoint.x * 3 - 13}
          y={steps[0].schemePoint.y * 1.4 - 13}
          width="26"
          height="26"
          rx="3"
          fill="none"
          stroke="var(--text)"
          strokeWidth="2"
        />
        <path
          d={`M${steps[steps.length - 1].schemePoint.x * 3} ${steps[steps.length - 1].schemePoint.y * 1.4 - 16} l16 16 l-16 16 l-16 -16 z`}
          fill="none"
          stroke="var(--text)"
          strokeWidth="2"
        />
        {steps.map((item, index) => (
          <g key={item.id}>
            <circle
              cx={item.schemePoint.x * 3}
              cy={item.schemePoint.y * 1.4}
              r={index === current ? 12 : 7}
              fill={
                index === current ? "var(--primary)" : "currentColor"
              }
              stroke="var(--text)"
              strokeWidth="3"
            />
            {item.barrierIds.length > 0 && (
              <path
                d={`M${item.schemePoint.x * 3 + 11} ${item.schemePoint.y * 1.4 - 17} l8 -14 l8 14 z`}
                fill="var(--primary)"
                stroke="var(--text)"
                strokeWidth="2"
              />
            )}
          </g>
        ))}
      </svg>
      <div className="session-map-legend">
        <span>□ Старт</span>
        <span>◇ Финиш</span>
        <span>● Текущий шаг</span>
        <span>△ Барьер</span>
      </div>
      <p>
        Условная схема, не карта и не GPS. От начала к месту назначения;
        текущий шаг {current + 1}.{" "}
        {warnings.length
          ? `На шаге отмечено: ${warnings.map((w) => w.description).join(", ")}.`
          : ""}
      </p>
    </>
  );
}
