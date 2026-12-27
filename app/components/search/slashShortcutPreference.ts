const storageKey = "show-repos:slash-shortcut-enabled";

export function readSlashShortcutPreference() {
  try {
    return window.localStorage.getItem(storageKey) !== "false";
  } catch {
    return true;
  }
}

export function saveSlashShortcutPreference(enabled: boolean) {
  try {
    window.localStorage.setItem(storageKey, String(enabled));
  } catch {
    // The setting still applies for this visit.
  }
}
