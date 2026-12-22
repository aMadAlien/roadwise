import { useEffect, useState } from "react";
import { InstructorCatalogPage } from "./pages/InstructorCatalogPage";
import { InstructorProfilePage } from "./pages/InstructorProfilePage";
import { InstructorRegistrationPage } from "./pages/InstructorRegistrationPage";
import { InstructorAdminPage } from "./pages/InstructorAdminPage";
import { instructorPagePath, instructorPath } from "./routes";
import { InstructorAuthProvider, useInstructorAuth } from "./components/InstructorAuth";
import { Memberships, MySchools, SchoolAdmin, SchoolCatalog, SchoolEditor, SchoolProfile } from "./pages/SchoolPages";
import "./instructors.css";

function instructorRoute(pathname: string) {
  if (pathname === "/instructors" || pathname === "/instructors/") return { page: "catalog" as const };
  if (pathname === "/instructors/register" || pathname === "/instructors/register/") return { page: "register" as const };
  if (pathname === "/instructors/profile" || pathname === "/instructors/profile/") return { page: "register" as const };
  if (pathname === "/instructors/admin" || pathname === "/instructors/admin/") return { page: "admin" as const };
  if (pathname === "/instructors/schools" || pathname === "/instructors/schools/") return { page: "schools" as const };
  if (pathname === "/instructors/schools/mine") return { page: "my-schools" as const };
  if (pathname === "/instructors/schools/new") return { page: "new-school" as const };
  if (pathname === "/instructors/schools/admin") return { page: "school-admin" as const };
  if (pathname === "/instructors/memberships") return { page: "memberships" as const };
  const schoolEdit = pathname.match(/^\/instructors\/schools\/edit\/([a-f0-9-]{36})\/?$/i);
  if (schoolEdit) return { page: "edit-school" as const, id: schoolEdit[1] };
  const schoolProfile = pathname.match(/^\/instructors\/schools\/(school-[a-f0-9]+)\/?$/);
  if (schoolProfile) return { page: "school-profile" as const, slug: schoolProfile[1] };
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // const { session } = useInstructorAuth();

  useEffect(() => {
    document.body.classList.add("instructors-mode");
    return () => document.body.classList.remove("instructors-mode");
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (route.page !== "catalog") onReady();
  }, [route.page, onReady]);

  return (
    <InstructorAuthProvider><div className="ins-platform">
      <header className="ins-header">
        <a className="ins-brand" href={instructorPath("/")} aria-label="Roadwise — головна">
          <span className="ins-brand-mark" aria-hidden="true">R</span>
          <span>roadwise<small>ТВОЯ ДОРОГА ДО ВПЕВНЕНОСТІ</small></span>
        </a>
        {mobileMenuOpen && <button className="ins-menu-backdrop" type="button" aria-label="Закрити меню" onClick={() => setMobileMenuOpen(false)} />}
        <nav id="ins-mobile-navigation" className={`ins-nav${mobileMenuOpen ? " is-open" : ""}`} aria-label="Навігація платформи">
          <a className={route.page === "catalog" ? "is-active" : ""} href={instructorPath("/instructors")} onClick={() => setMobileMenuOpen(false)}>Інструктори</a>
          <a className={route.page === "schools" ? "is-active" : ""} href={instructorPath("/instructors/schools")} onClick={() => setMobileMenuOpen(false)}>Автошколи</a>

          <InstructorHeaderLinks onNavigate={() => setMobileMenuOpen(false)} />
          <AuthenticatedHeaderLinks onNavigate={() => setMobileMenuOpen(false)} />
        </nav>
        <button
          className={`ins-mobile-menu-toggle${mobileMenuOpen ? " is-open" : ""}`}
          type="button"
          aria-label={mobileMenuOpen ? "Закрити меню" : "Відкрити меню"}
          aria-expanded={mobileMenuOpen}
          aria-controls="ins-mobile-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <span /><span /><span />
        </button>
      </header>
      {route.page === "catalog" && <InstructorCatalogPage onReady={onReady} />}
      {route.page === "profile" && <InstructorProfilePage slug={route.slug} />}
      {route.page === "register" && <InstructorRegistrationPage />}
      {route.page === "admin" && <InstructorAdminPage />}
      {route.page === "schools" && <SchoolCatalog />}
      {route.page === "my-schools" && <MySchools />}
      {route.page === "new-school" && <SchoolEditor />}
      {route.page === "edit-school" && <SchoolEditor id={route.id} />}
      {route.page === "school-profile" && <SchoolProfile slug={route.slug} />}
      {route.page === "school-admin" && <SchoolAdmin />}
      {route.page === "memberships" && <main className="ins-main ins-content"><Memberships /></main>}
      {route.page === "not-found" && <main className="ins-not-found"><p className="ins-eyebrow">Roadwise · Інструктори</p><h1>Сторінку не знайдено</h1><p>Перевір посилання або повернись до каталогу.</p><a className="ins-button ins-button--primary" href={instructorPath("/instructors")}>До каталогу</a></main>}
    </div></InstructorAuthProvider>
  );
}


const InstructorHeaderLinks = ({ onNavigate }: { onNavigate: () => void }) => {
  const { session } = useInstructorAuth();
  const route = instructorRoute(instructorPagePath(window.location.pathname));

  if (!session?.authenticated) return (
    <a className={route.page === "register" ? "is-active" : ""} href={instructorPath("/instructors/register")} onClick={onNavigate}>Для інструкторів</a>
  );
  return (
    <>
      {/* <a className={route.page === "profile" ? "is-active" : ""} href={instructorPath("/instructors/profile")}>Мій профіль</a> */}
      <a className={route.page === "memberships" ? "is-active" : ""} href={instructorPath("/instructors/memberships")} onClick={onNavigate}>Заявки</a>
    </>
  );
};

const AuthenticatedHeaderLinks = ({ onNavigate }: { onNavigate: () => void }) => {
  const { session } = useInstructorAuth();

  if (!session?.authenticated) return (
    <a className="ins-header-cta" href={instructorPath("/instructors/register")} onClick={onNavigate}>Створити профіль <span aria-hidden="true">↗</span></a>
  );
  return (
    <a className="ins-header-cta" href={instructorPath("/instructors/profile")} onClick={onNavigate}>Мій профіль <span aria-hidden="true">↗</span></a>
  );
};