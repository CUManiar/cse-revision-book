/**
 * Resilient in-memory + hash router.
 *
 * Updates React state immediately on `navigate()` so navigation never fails
 * inside sandboxed `srcdoc` iframes or `file://` URLs, while also syncing the
 * URL hash when the browser environment allows it.
 */
import { useEffect, useState, useSyncExternalStore } from "react";

function readInitialPath(): string {
  try {
    const raw = window.location.hash.replace(/^#\/?/, "").trim();
    if (!raw) return "";
    return raw
      .split("/")
      .filter(Boolean)
      .slice(0, 3)
      .map((s) => decodeURIComponent(s))
      .join("/");
  } catch {
    return "";
  }
}

let currentPath = readInitialPath();
const listeners = new Set<(path: string) => void>();

export function navigate(path: string, subjectFilter?: string) {
  currentPath = path;
  if (subjectFilter !== undefined) {
    activeSubjectFilter = subjectFilter;
    filterListeners.forEach((fn) => fn());
  }
  try {
    const nextHash = path ? `#/${path}` : "#/";
    if (window.location.protocol !== "about:") {
      window.history.replaceState(null, "", nextHash);
    }
  } catch {
    // Ignore history security restrictions in sandboxed srcdoc iframes.
  }
  listeners.forEach((fn) => fn(currentPath));
}

let activeSubjectFilter = "all";
const filterListeners = new Set<() => void>();

export function getSubjectFilter(): string {
  return activeSubjectFilter;
}

export function setSubjectFilter(subjectId: string) {
  activeSubjectFilter = subjectId;
  filterListeners.forEach((fn) => fn());
}

/** Re-renders the Index when a subject pill is selected without changing route. */
export function useSubjectFilter(): string {
  return useSyncExternalStore(
    (listener) => {
      filterListeners.add(listener);
      return () => filterListeners.delete(listener);
    },
    getSubjectFilter,
    () => "all",
  );
}

export function useRoutePath(): string {
  const [path, setPath] = useState<string>(() => currentPath);

  useEffect(() => {
    const onUpdate = (next: string) => setPath(next);
    listeners.add(onUpdate);

    const onHash = () => {
      const next = readInitialPath();
      if (next !== currentPath) {
        currentPath = next;
        listeners.forEach((fn) => fn(currentPath));
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      listeners.delete(onUpdate);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  return path;
}
