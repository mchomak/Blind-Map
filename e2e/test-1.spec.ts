import { expect, test, type Page } from "@playwright/test";

async function start(page: Page, profile: RegExp) {
  await page.goto("/test_1");
  await page.getByRole("button", { name: profile }).click();
  await page.getByRole("button", { name: /Поликлиника «Берёзка»/ }).click();
  await page.getByRole("button", { name: "Начать демомаршрут" }).click();
}

test("V3 profiles preserve the current prototype and its local settings", async ({ page }) => {
  await page.goto("/test_1");
  await expect(page.getByRole("heading", { name: "Как вам удобнее?" })).toBeVisible();
  await page.getByRole("button", { name: /Текст и экранный диктор/ }).click();
  await page.getByRole("link", { name: "Настройки" }).click();
  await page.getByLabel("Тема").selectOption("contrast");
  await page.reload();
  await expect(page.getByLabel("Тема")).toHaveValue("contrast");
  await page.goto("/#/settings");
  await expect(page.getByLabel("Тема")).toHaveValue("dark");
});

test("text navigation keeps its step through report and early exit cancellation", async ({ page }) => {
  await start(page, /Текст и экранный диктор/);
  await expect(page.getByRole("button", { name: /карт/i })).toHaveCount(0);
  await page.getByRole("button", { name: "Следующий демошаг" }).click();
  await page.getByRole("button", { name: "Пауза" }).click();
  await page.getByRole("button", { name: "Сообщить о барьере" }).click();
  await page.getByLabel("Описание").fill("Проход перекрыт");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Удалить черновик?" })).toBeFocused();
  await page.getByRole("button", { name: "Продолжить редактирование" }).click();
  await expect(page.getByLabel("Описание")).toHaveValue("Проход перекрыт");
  await page.getByRole("button", { name: "Проверить сообщение" }).click();
  await page.getByRole("button", { name: "Исправить" }).click();
  await expect(page.getByLabel("Описание")).toHaveValue("Проход перекрыт");
  await page.getByRole("button", { name: "Проверить сообщение" }).click();
  await page.getByRole("button", { name: "Сохранить и вернуться" }).click();
  await expect(page.getByRole("button", { name: "Сообщить о барьере" })).toBeFocused();
  await page.getByRole("button", { name: "Завершить" }).click();
  await page.getByRole("button", { name: "Вернуться к шагу" }).click();
  await expect(page.getByText("Шаг 2 из 5", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Следующий демошаг" })).toBeDisabled();
});

test("search works at 320 px and restores the result after going back", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 570 });
  await page.goto("/test_1");
  await page.getByRole("button", { name: /Карта и крупные ориентиры/ }).click();
  await page.getByRole("button", { name: "Поиск места" }).click();
  await expect(page.getByRole("heading", { name: "Поиск места" })).toBeFocused();
  await page.getByRole("tab", { name: "Категории" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "История" })).toBeFocused();
  await expect(page.getByText("Здесь будут недавно открытые места.")).toBeVisible();
  await page.getByLabel("Название или адрес").fill("Берёзка");
  const result = page.getByRole("button", { name: /^Поликлиника «Берёзка»/ });
  await result.click();
  const startButton = page.getByRole("button", { name: "Начать демомаршрут" });
  expect((await startButton.boundingBox())!.height).toBeGreaterThanOrEqual(64);
  await page.getByRole("button", { name: "Назад" }).click();
  await expect(result).toBeFocused();
  await expect(page.getByLabel("Название или адрес")).toHaveValue("Берёзка");
  await page.getByRole("tab", { name: "История" }).click();
  await expect(result).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("map is optional and stays unavailable while position is uncertain", async ({ page }) => {
  await start(page, /Карта и крупные ориентиры/);
  await page.getByRole("button", { name: "Развернуть карту" }).click();
  await expect(page.getByRole("img", { name: /Условная схема/ })).toBeVisible();
  await page.getByRole("button", { name: "Где я?" }).click();
  await page.getByRole("button", { name: "Местоположение неточно" }).click();
  await expect(page.getByRole("img", { name: /Условная схема/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Повторить проверку" }).click();
  await expect(page.getByRole("button", { name: "Продолжить" })).toBeVisible();
});
