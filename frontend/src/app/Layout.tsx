/**
 * @file App frame: skip link, sticky header (wordmark, primary nav, theme and AI settings), main landmark, footer.
 * Owns: global navigation, the active-route indicator and the privacy/disclaimer footer.
 * Does not: fetch data or know about page content.
 * States: nav item active (aria-current="page" + underline); header gains a hairline after scrolling.
 * A11y: one <header>, <nav aria-label>, <main id="main" tabIndex=-1> (focused on route change), <footer>; 44 px targets.
 */
import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Monitor, Moon, Settings2, Sun } from "lucide-react";
import { SkipLink } from "../components/ui/Feedback.tsx";
import { buttonClass } from "../components/ui/Button.tsx";
import { cx } from "../lib/cx.ts";
import { useTheme } from "../styles/theme.ts";
import { ROUTES } from "./routes.ts";

const NAV = [
  { href: ROUTES.dashboard, label: "Dashboard" },
  { href: ROUTES.roadmap, label: "Roadmap" },
  { href: ROUTES.projects, label: "Projects" },
] as const;

const THEME_ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** Theme toggle that cycles system → light → dark and names the current mode. */
function ThemeToggle() {
  const { preference, cycle } = useTheme();
  const Icon = THEME_ICON[preference];
  return (
    <button
      type="button"
      onClick={cycle}
      className="icon-button"
      aria-label={`Theme: ${preference}. Change theme`}
      title={`Theme: ${preference}`}
    >
      <Icon aria-hidden className="size-[18px]" />
    </button>
  );
}

/**
 * Primary navigation with the active route marked.
 * @returns Nav element.
 */
function PrimaryNav() {
  const [location] = useLocation();
  return (
    <nav
      aria-label="Primary"
      className="order-last -mx-1 flex w-full gap-1 overflow-x-auto [scrollbar-width:none] sm:order-none sm:mx-0 sm:w-auto [&::-webkit-scrollbar]:hidden"
    >
      {NAV.map((item) => {
        const active = location === item.href || location.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cx("nav-link", active && "nav-link-active")}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Page frame.
 * @param props - Page content.
 * @param props.children - Routed page.
 */
export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <SkipLink />
      <header className="sticky top-0 z-30 border-b border-border/60 bg-bg/75 backdrop-blur-xl backdrop-saturate-150 supports-[not(backdrop-filter:blur(1px))]:bg-bg">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2.5 sm:px-8">
          <Link
            href={ROUTES.home}
            className="font-display text-xl font-semibold tracking-tight text-ink no-underline"
            aria-label="RoleReady home"
          >
            RoleReady
          </Link>
          <PrimaryNav />
          <div className="ml-auto flex items-center gap-1">
            <Link
              href={ROUTES.settings}
              className="icon-button"
              aria-label="AI provider settings"
              title="AI provider settings"
            >
              <Settings2 aria-hidden className="size-[18px]" />
            </Link>
            <ThemeToggle />
            {/* Wrapper controls visibility: buttonClass already sets a display value that would beat `hidden`. */}
            <span className="ml-2 hidden sm:block">
              <Link href={ROUTES.analyze} className={buttonClass("primary", "sm")}>
                Analyse GitHub
              </Link>
            </span>
          </div>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="route-enter mx-auto w-full max-w-[1120px] flex-1 px-4 pt-8 pb-20 outline-none sm:px-8 sm:pt-12"
      >
        {children}
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-2 px-4 py-6 text-sm text-ink-muted sm:flex-row sm:justify-between sm:px-8">
          <p>
            Your data stays in this browser. Only public GitHub repositories are read, never run.
          </p>
          <p>Signals found in code, not a hiring prediction.</p>
        </div>
      </footer>
    </div>
  );
}
