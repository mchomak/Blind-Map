import { test, expect } from "@playwright/test";

test("late microphone permission releases tracks after leaving report", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { resolveMic: () => void; stopped: number };
    w.stopped = 0;
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: () =>
          new Promise((resolve) => {
            w.resolveMic = () =>
              resolve({ getTracks: () => [{ stop: () => w.stopped++ }] });
          }),
      },
    });
    Object.defineProperty(window, "MediaRecorder", { value: class {} });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /найти маршрут/i }).click();
  await page
    .getByRole("button", { name: /выбрать место/i })
    .first()
    .click();
  await page
    .getByRole("button", { name: /посмотреть маршрут/i })
    .first()
    .click();
  await page.getByRole("button", { name: /начать демонавигацию/i }).click();
  await page.getByRole("button", { name: /сообщить о барьере/i }).click();
  await page.getByText("Аудиозаметка", { exact: true }).click();
  await page.getByRole("button", { name: "Начать запись" }).click();
  await page.getByRole("button", { name: "Отмена" }).click();
  await page.evaluate(() =>
    (window as unknown as { resolveMic: () => void }).resolveMic(),
  );
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { stopped: number }).stopped),
    )
    .toBe(1);
});

test("recording can be reviewed, edited and deleted before saving", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }),
      },
    });
    class FakeRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({
          data: new Blob(["audio"], { type: this.mimeType }),
        });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /найти маршрут/i }).click();
  await page
    .getByRole("button", { name: /выбрать место/i })
    .first()
    .click();
  await page
    .getByRole("button", { name: /посмотреть маршрут/i })
    .first()
    .click();
  await page.getByRole("button", { name: /начать демонавигацию/i }).click();
  await page.getByRole("button", { name: /сообщить о барьере/i }).click();
  await page.getByText("Аудиозаметка", { exact: true }).click();
  await page.getByRole("button", { name: "Начать запись" }).click();
  await page.getByRole("button", { name: "Остановить запись" }).click();
  await expect(page.locator("audio")).toBeVisible();
  await page.getByLabel("Описание").fill("Препятствие");
  await page.getByRole("button", { name: "Проверить сообщение" }).click();
  await expect(
    page.getByText(/добавлена, только в памяти вкладки/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Исправить" }).click();
  await page.getByText("Аудиозаметка", { exact: true }).click();
  await expect(page.locator("audio")).toBeVisible();
  await page.getByRole("button", { name: "Удалить запись" }).click();
  await expect(page.locator("audio")).toHaveCount(0);
  await page.getByLabel("Описание").fill("");
  await expect(
    page.getByRole("button", { name: "Проверить сообщение" }),
  ).toBeDisabled();
});

test("local speech reads instructions and stops on pause", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { spoken: string; cancels: number };
    w.spoken = "";
    w.cancels = 0;
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => [{ lang: "ru-RU", localService: true }],
        speak: (u: { text: string }) => {
          w.spoken = u.text;
        },
        cancel: () => {
          w.cancels++;
        },
      },
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: class {
        constructor(public text: string) {}
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /найти маршрут/i }).click();
  await page
    .getByRole("button", { name: /выбрать место/i })
    .first()
    .click();
  await page
    .getByRole("button", { name: /посмотреть маршрут/i })
    .first()
    .click();
  await page.getByRole("button", { name: /начать демонавигацию/i }).click();
  await page.getByText("Озвучивание", { exact: true }).click();
  await page.getByRole("button", { name: "Повторить инструкцию" }).click();
  expect(
    await page.evaluate(() => (window as unknown as { spoken: string }).spoken),
  ).toContain(await page.locator(".session-instruction .hero").innerText());
  const before = await page.evaluate(
    () => (window as unknown as { cancels: number }).cancels,
  );
  await page.getByRole("button", { name: "Пауза", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { cancels: number }).cancels),
    )
    .toBeGreaterThan(before);
  await expect(
    page.getByRole("button", { name: "Повторить инструкцию" }),
  ).toHaveCount(0);
});
