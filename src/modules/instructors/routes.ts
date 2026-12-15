export function instructorPath(path: string) {
  const base = typeof window !== "undefined" && window.location.pathname.startsWith("/test/") ? "/test" : "";
  return `${base}${path}`;
}

export function instructorPagePath(pathname: string) {
  return pathname.replace(/^\/test(?=\/)/, "") || "/";
}

export function setInstructorMetadata(title: string, description: string, path: string) {
  document.title = title;
  const descriptionMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (descriptionMeta) descriptionMeta.content = description;
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) canonical.href = `${window.location.origin}${instructorPath(path)}`;
}
