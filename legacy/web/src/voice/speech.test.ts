import { describe, it, expect, vi } from "vitest";
import { speakLocal } from "./speech";

describe("local speech", () => {
  it("refuses remote voices and cancels previous speech", () => {
    const synth = {
      cancel: vi.fn(),
      speak: vi.fn(),
      getVoices: () => [{ lang: "ru-RU", localService: false }],
    };
    expect(
      speakLocal(
        "тест",
        synth as unknown as SpeechSynthesis,
        class {} as typeof SpeechSynthesisUtterance,
      ),
    ).toBe(false);
    expect(synth.cancel).toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
  });
});
