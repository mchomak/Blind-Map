import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: RegExp) => page.getByRole("button", { name });

async function preview(page: Page) {
  await page.goto("/");
  await button(page, /найти маршрут/i).click();
  await button(page, /выбрать место/i)
    .first()
    .click();
  await button(page, /посмотреть маршрут/i)
    .first()
    .click();
  await expect(button(page, /начать демонавигацию/i)).toBeVisible();
}

async function navigate(page: Page) {
  await preview(page);
  await button(page, /начать демонавигацию/i).click();
  await expect(button(page, /следующий шаг/i)).toBeVisible();
}

test("U01: route progress survives view changes and reaches completion", async ({
  page,
}) => {
  await navigate(page);
  await button(page, /следующий шаг/i).click();
  const progress = await page
    .getByText(/шаг\s*2\s*(из|\/)/i)
    .first()
    .textContent();
  expect(progress).toBeTruthy();
  await button(page, /^карта$/i).click();
  await expect(page.getByText(/шаг\s*2\s*(из|\/)/i).first()).toBeVisible();
  await button(page, /^инструкции$/i).click();
  await expect(page.getByText(/шаг\s*2\s*(из|\/)/i).first()).toBeVisible();
  for (
    let i = 0;
    i < 20 && (await button(page, /следующий шаг/i).isEnabled());
    i++
  ) {
    await button(page, /следующий шаг/i).click();
  }
  await button(page, /завершить/i).click();
  await expect(
    page
      .getByText(/демонавигация завершена|вы прибыли|маршрут завершён/i)
      .first(),
  ).toBeVisible();
});

test("U02: saved route survives reload and can be removed", async ({
  page,
}) => {
  await preview(page);
  await button(page, /сохранить маршрут/i).click();
  await page.getByRole("link", { name: /избранное/i }).click();
  await page.reload();
  await expect(page.getByText(/маршруты/i).first()).toBeVisible();
  await button(page, /удалить.*маршрут|убрать.*из избранного/i)
    .first()
    .click();
  await page.reload();
  await expect(
    page.getByText(/нет сохранённых маршрутов|пока нет маршрутов/i),
  ).toBeVisible();
});

test("U03: cancellation and saving a report preserve the current step", async ({
  page,
}) => {
  await navigate(page);
  await button(page, /следующий шаг/i).click();
  await button(page, /сообщить о барьере/i).click();
  await button(page, /отмена|отменить/i).click();
  await expect(page.getByText(/шаг\s*2\s*(из|\/)/i).first()).toBeVisible();
  await button(page, /сообщить о барьере/i).click();
  await page.getByLabel("Описание").fill("Демонстрационное препятствие");
  await button(page, /проверить|далее/i).click();
  await expect(
    page.getByText(/Описание: Демонстрационное препятствие/),
  ).toBeVisible();
  await button(page, /сохранить/i).dblclick();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("mbb:prototype:v1") || "{}").reports,
    ),
  ).toHaveLength(1);
  await expect(page.getByText(/сохранено на устройстве/i)).toBeVisible();
  await button(page, /вернуться|готово/i).click();
  await expect(page.getByText(/шаг\s*2\s*(из|\/)/i).first()).toBeVisible();
});

test("U04: inaccurate location pauses and can be rechecked", async ({
  page,
}) => {
  await navigate(page);
  const instruction = await page
    .locator(".session-instruction .hero")
    .textContent();
  expect(instruction).toBeTruthy();
  await button(page, /где я/i).click();
  await expect(page.getByText(/условн|демонстрацион/i).first()).toBeVisible();
  await button(page, /неточн/i).click();
  await expect(page.getByText(/местоположение неточно/i).first()).toBeVisible();
  await expect(button(page, /следующий шаг/i)).toBeDisabled();
  await button(page, /^карта$/i).click();
  await expect(page.getByText(instruction!, { exact: true })).toHaveCount(0);
  await button(page, /повторить проверку/i).click();
  await expect(button(page, /продолжить/i)).toBeVisible();
});

test("U05: settings persist, reset can be cancelled and confirmed", async ({
  page,
}) => {
  await page.goto("/#/settings");
  await page.getByLabel(/тема/i).selectOption("light");
  await page.getByLabel(/размер текста/i).selectOption("large");
  await page.reload();
  await expect(page.getByLabel(/тема/i)).toHaveValue(/light|светл/i);
  await expect(page.getByLabel(/размер текста/i)).toHaveValue(/large|крупн/i);
  await button(page, /сброс.*данн/i).click();
  await button(page, /отмена|отменить/i).click();
  await expect(page.getByLabel(/тема/i)).toHaveValue(/light|светл/i);
  await button(page, /сброс.*данн/i).click();
  await button(page, /подтвердить|сбросить/i)
    .last()
    .click();
  await page.reload();
  await expect(page.getByLabel(/тема/i)).toHaveValue(/dark|тёмн/i);
});

test("U06: survey candidates are locally saved and return to settings", async ({
  page,
}) => {
  await page.goto("/#/settings");
  await page.getByRole("link", { name: /обследование/i }).click();
  await button(page, /начать.*обследован/i).click();
  await button(page, /отметить объект/i).click();
  await button(page, /далее|результат/i).click();
  await expect(page.getByText(/кандидат.*проверка/i).first()).toBeVisible();
  await expect(page.getByText(/алгоритм.*не запускал/i)).toBeVisible();
  await button(page, /сохранить/i).click();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("mbb:prototype:v1") || "{}").surveys,
    ),
  ).toHaveLength(1);
  await button(page, /вернуться/i).click();
  await expect(page.getByRole("heading", { name: /настройки/i })).toBeVisible();
});

test("U07: empty search can be cleared; browser Back and keyboard work", async ({
  page,
}) => {
  await page.goto("/");
  const search = page
    .getByRole("searchbox")
    .or(page.getByRole("textbox", { name: /поиск/i }))
    .first();
  await search.focus();
  await page.keyboard.type("несуществующее место 987654");
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(/ничего не найдено|нет результатов/i),
  ).toBeVisible();
  await button(page, /очистить поиск/i).focus();
  await page.keyboard.press("Enter");
  await expect(search).toHaveValue("");
  await page.getByRole("link", { name: /настройки/i }).click();
  await page.goBack();
  await expect(
    page
      .getByRole("heading", { name: /маршруты|куда идём|результаты поиска/i })
      .first(),
  ).toBeVisible();
});

test("early finish does not claim arrival", async ({ page }) => {
  await navigate(page);
  await button(page, /^завершить$/i).click();
  await expect(page.getByText(/завершена досрочно/i)).toBeVisible();
  await expect(page.getByText(/вы прибыли/i)).toHaveCount(0);
});

test("U07: neutral recommendation and missing route remain honest", async ({
  page,
}) => {
  await page.goto("/#/place/mfc");
  await expect(
    page.getByText(/недостаточно данных для рекомендации/i),
  ).toBeVisible();
  await expect(page.getByText(/рекомендуем для демо/i)).toHaveCount(0);
  await page.goto("/#/place/hospital");
  await expect(page.getByText(/маршрутов пока нет/i)).toBeVisible();
  await button(page, /вернуться к поиску/i).click();
  await expect(
    page.getByRole("heading", { name: /результаты поиска/i }),
  ).toBeFocused();
});

test("keyboard only: home to report and back", async ({ page }) => {
  await page.goto("/");
  async function activate(name: RegExp) {
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      if (
        await focused.evaluate(
          (el, pattern) =>
            new RegExp(pattern, "i").test(
              el.getAttribute("aria-label") || el.textContent || "",
            ),
          name.source,
        )
      ) {
        await page.keyboard.press("Enter");
        return;
      }
    }
    throw new Error(`Keyboard control not reached: ${name}`);
  }
  await activate(/найти маршрут/);
  await expect(
    page.getByRole("heading", { name: /результаты поиска/i }),
  ).toBeFocused();
  await activate(/выбрать место/);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await activate(/посмотреть маршрут/);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await activate(/начать демонавигацию/);
  await expect(
    page.getByRole("heading", { name: /^навигация$/i }),
  ).toBeFocused();
  await expect(
    page.getByRole("navigation", { name: /основная навигация/i }),
  ).toHaveCount(0);
  await activate(/сообщить о барьере/);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await activate(/отмена/);
  await expect(
    page.getByRole("heading", { name: /^навигация$/i }),
  ).toBeFocused();
});
