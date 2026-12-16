export function instructorPath(path: string) {
  return path;
}

export function instructorPagePath(pathname: string) {
  return pathname || "/";
}

export function setInstructorMetadata(title: string, description: string, path: string) {
  document.title = title;
  const descriptionMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (descriptionMeta) descriptionMeta.content = description;
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) canonical.href = `${window.location.origin}${instructorPath(path)}`;
}
