import { useEffect } from "react";
import { InstructorCatalogPage } from "./pages/InstructorCatalogPage";
import { InstructorProfilePage } from "./pages/InstructorProfilePage";
import { InstructorRegistrationPage } from "./pages/InstructorRegistrationPage";
import { InstructorAdminPage } from "./pages/InstructorAdminPage";
import { instructorPagePath, instructorPath } from "./routes";
import "./instructors.css";

function instructorRoute(pathname: string) {
  if (pathname === "/instructors" || pathname === "/instructors/") return { page: "catalog" as const };
  if (pathname === "/instructors/register" || pathname === "/instructors/register/") return { page: "register" as const };
  if (pathname === "/instructors/admin" || pathname === "/instructors/admin/") return { page: "admin" as const };
  const profileMatch = pathname.match(/^\/instructor\/([^/]+)\/?$/);
  if (profileMatch) {
    try {
      return { page: "profile" as const, slug: decodeURIComponent(profileMatch[1]) };
    } catch {
      return { page: "not-found" as const };
    }
  }
  return { page: "not-found" as const };
}

export function isInstructorRoute(pathname: string) {
  const routePath = instructorPagePath(pathname);
  return routePath === "/instructors" || routePath.startsWith("/instructors/") || routePath.startsWith("/instructor/");
}

export function InstructorPlatform({ onReady }: { onReady: () => void }) {
  const route = instructorRoute(instructorPagePath(window.location.pathname));

  useEffect(() => {
    document.body.classList.add("instructors-mode");
    return () => document.body.classList.remove("instructors-mode");
  }, []);

  useEffect(() => {
    if (route.page !== "catalog") onReady();
  }, [route.page, onReady]);

  return (
    <div className="ins-platform">
      <header className="ins-header">
        <a className="ins-brand" href={instructorPath("/")} aria-label="Roadwise — головна">
          <span className="ins-brand-mark" aria-hidden="true">R</span>
          <span>roadwise<small>ТВОЯ ДОРОГА ДО ВПЕВНЕНОСТІ</small></span>
        </a>
        <nav className="ins-nav" aria-label="Навігація платформи">
          <a className={route.page === "catalog" ? "is-active" : ""} href={instructorPath("/instructors")}>Інструктори</a>
          <a className={route.page === "register" ? "is-active" : ""} href={instructorPath("/instructors/register")}>Для інструкторів</a>
        </nav>
        <a className="ins-header-cta" href={instructorPath("/instructors/register")}>Створити профіль <span aria-hidden="true">↗</span></a>
      </header>
      {route.page === "catalog" && <InstructorCatalogPage onReady={onReady} />}
      {route.page === "profile" && <InstructorProfilePage slug={route.slug} />}
      {route.page === "register" && <InstructorRegistrationPage />}
      {route.page === "admin" && <InstructorAdminPage />}
      {route.page === "not-found" && <main className="ins-not-found"><p className="ins-eyebrow">Roadwise · Інструктори</p><h1>Сторінку не знайдено</h1><p>Перевір посилання або повернись до каталогу.</p><a className="ins-button ins-button--primary" href={instructorPath("/instructors")}>До каталогу</a></main>}
    </div>
  );
}
