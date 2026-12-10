export function outcomeHref(url: string, outcomeRef: string): string {
  const code = outcomeRef.trim();
  if (!code) return url;
  try {
    const next = new URL(url);
    next.searchParams.set("ref", code);
    return next.toString();
  } catch {
    const join = url.includes("?") ? "&" : "?";
    return `${url}${join}ref=${encodeURIComponent(code)}`;
  }
}
