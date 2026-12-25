import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowLeft, Route, Heart, Settings, Search, Info } from "lucide-react";

type Content = { children: ReactNode };
export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet" | "danger";
}) {
  return (
    <button className={`button button--${variant} ${className}`} {...props} />
  );
}
export function Stack({ children }: Content) {
  return <div className="stack">{children}</div>;
}
export function Alert({ children }: Content) {
  return (
    <div className="alert">
      <Info aria-hidden="true" size={22} />
      <div>{children}</div>
    </div>
  );
}
export function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="search-field">
      <Search aria-hidden="true" size={22} />
      <input
        type="search"
        aria-label="Поиск места"
        placeholder="Название или адрес"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
export function BottomNav({
  active,
}: {
  active: "home" | "favorites" | "settings";
}) {
  const links = [
    { id: "home", label: "Маршруты", href: "#/", Icon: Route },
    { id: "favorites", label: "Избранное", href: "#/favorites", Icon: Heart },
    { id: "settings", label: "Настройки", href: "#/settings", Icon: Settings },
  ] as const;
  return (
    <nav className="bottom-nav" aria-label="Основная навигация">
      {links.map(({ id, label, href, Icon }) => (
        <a
          href={href}
          key={id}
          aria-current={active === id ? "page" : undefined}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
export function AppHeader({
  title,
  onBack,
  showBackLabel = false,
}: {
  title: string;
  onBack?: () => void;
  showBackLabel?: boolean;
}) {
  return (
    <header className="app-header">
      {onBack && (
        <button className="back" onClick={onBack} aria-label="Назад">
          <ArrowLeft aria-hidden="true" />
          {showBackLabel && <span>Назад</span>}
        </button>
      )}
      <h1>{title}</h1>
    </header>
  );
}
export function DemoNotice() {
  return (
    <p className="demo-notice">
      Демонстрационные данные · не для реальной навигации
    </p>
  );
}
export function EmptyState({ children }: Content) {
  return <div className="surface empty-state">{children}</div>;
}
