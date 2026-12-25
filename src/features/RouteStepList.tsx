import { observationsForStep, type RouteStep } from "../data";

export function RouteStepList({ steps, current }: { steps: RouteStep[]; current?: number }) {
  return (
    <ol className="v3-step-list">
      {steps.map((step, index) => (
        <li key={step.id} aria-current={current === index ? "step" : undefined} id={current === index ? "current-demo-step" : undefined} tabIndex={current === index ? -1 : undefined}>
          <strong>{current === index && "Текущий шаг. "}{step.instructionStandard}</strong>
          <p>Участок: {step.segmentDistanceM} м</p>
          {step.landmark && <p>Ориентир: {step.landmark}</p>}
          {observationsForStep(step.id).map((observation) => (
            <p key={observation.id}>
              {step.barrierIds.includes(observation.id) ? "Предупреждение: " : ""}
              {observation.description}
            </p>
          ))}
        </li>
      ))}
    </ol>
  );
}
