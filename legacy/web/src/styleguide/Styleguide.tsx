import { useState } from "react";
import { ArrowUp, MapPin } from "lucide-react";
import {
  Alert,
  AppHeader,
  BottomNav,
  Button,
  DemoNotice,
  EmptyState,
  SearchField,
  Stack,
} from "../components/ui";

export default function Styleguide() {
  const [query, setQuery] = useState("");
  return (
    <div className="shell">
      <main>
        <AppHeader title="Дизайн-система" />
        <p className="muted">Каталог компонентов и примеры экранов</p>
        <Stack>
          <div className="row">
            <label>
              Тема{" "}
              <select
                defaultValue="dark"
                onChange={(e) =>
                  (document.documentElement.dataset.theme = e.target.value)
                }
              >
                <option value="dark">Тёмная</option>
                <option value="light">Светлая</option>
                <option value="contrast">Контрастная</option>
              </select>
            </label>
            <label>
              Текст{" "}
              <select
                defaultValue="normal"
                onChange={(e) =>
                  (document.documentElement.dataset.scale = e.target.value)
                }
              >
                <option value="normal">Обычный</option>
                <option value="large">Крупный</option>
                <option value="huge">Очень крупный</option>
              </select>
            </label>
          </div>
          <section>
            <h2>Действия и состояния</h2>
            <div className="row">
              <Button>Продолжить</Button>
              <Button variant="secondary">Подробнее</Button>
              <Button variant="quiet">Отмена</Button>
              <Button variant="danger">Удалить</Button>
              <Button disabled>Недоступно</Button>
            </div>
          </section>
          <section>
            <h2>Поля и прогресс</h2>
            <label htmlFor="example-note">Заметка</label>
            <textarea id="example-note" />
            <fieldset>
              <legend>Вид инструкций</legend>
              <label>
                <input type="radio" name="view-example" defaultChecked /> Список
              </label>
              <label>
                <input type="radio" name="view-example" /> Карта
              </label>
            </fieldset>
            <label htmlFor="example-progress">Пройдено 2 из 5 шагов</label>
            <progress id="example-progress" value={2} max={5} />
          </section>
          <section>
            <h2>Место и маршрут</h2>
            <div className="surface">
              <h3>Городская библиотека</h3>
              <p>Демонстрационное место · 450 м</p>
              <p>
                <strong>Обследован</strong> · обновлено недавно
              </p>
              <p>Маршрут без ступеней; покрытие на части пути неизвестно.</p>
              <Button variant="secondary" disabled>
                Подробнее — пример
              </Button>
            </div>
          </section>
          <section>
            <h2>Состояния</h2>
            <p>
              <strong>Успешно:</strong> маршрут сохранён
            </p>
            <Alert>
              <strong>Предупреждение:</strong> покрытие неизвестно
            </Alert>
            <p>
              <strong>Ошибка:</strong> не удалось сохранить данные
            </p>
          </section>
          <Alert>
            Данные маршрута демонстрационные. Проверяйте информацию на месте.
          </Alert>
          <EmptyState>Пока ничего не сохранено</EmptyState>
          <section className="surface">
            <p className="muted">ПРИМЕР ГЛАВНОГО ЭКРАНА</p>
            <h2>Куда идём?</h2>
            <p>Найдите место и выберите подходящий маршрут.</p>
            <SearchField value={query} onChange={setQuery} />
            <p className="row">
              <MapPin aria-hidden="true" /> Условное местоположение
            </p>
          </section>
          <section className="surface">
            <p className="muted">ПРИМЕР НАВИГАЦИИ</p>
            <h2>Инструкции</h2>
            <p className="hero">
              <ArrowUp aria-hidden="true" /> Идите прямо
            </p>
            <p>До следующего поворота 120 м</p>
            <Alert>Впереди возможен неровный участок</Alert>
            <p>
              <Button disabled>Следующий шаг — пример</Button>
            </p>
            <DemoNotice />
          </section>
        </Stack>
      </main>
      <BottomNav active="home" />
    </div>
  );
}
