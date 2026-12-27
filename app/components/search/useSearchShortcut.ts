import { useEffect, useRef, useState } from "react";

const slashShortcutStorageKey = "show-repos:slash-shortcut-enabled";

export function isComposing(event: KeyboardEvent) {
  // Some browsers report 229 when the key ends an IME composition.
  return event.isComposing || event.keyCode === 229;
}

function isEditableTarget(target: EventTarget) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.matches(
        'input, textarea, select, [role="textbox"], [role="combobox"]',
      ))
  );
}

export function useSearchShortcut() {
  const searchInput = useRef<HTMLInputElement>(null);
  const [slashShortcutEnabled, setSlashShortcutEnabled] = useState<
    boolean | null
  >(null);

  useEffect(() => {
    try {
      setSlashShortcutEnabled(
        window.localStorage.getItem(slashShortcutStorageKey) !== "false",
      );
    } catch {
      setSlashShortcutEnabled(true);
    }
  }, []);

  useEffect(() => {
    if (!slashShortcutEnabled) return undefined;

    function focusSearch(event: KeyboardEvent) {
      if (
        event.key !== "/" ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isComposing(event) ||
        event.composedPath().some(isEditableTarget)
      ) {
        return;
      }

      event.preventDefault();
      searchInput.current?.focus();
    }

    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [slashShortcutEnabled]);

  function updateSlashShortcut(enabled: boolean) {
    setSlashShortcutEnabled(enabled);
    try {
      window.localStorage.setItem(slashShortcutStorageKey, String(enabled));
    } catch {
      // The setting still applies for this visit.
    }
  }

  return { searchInput, slashShortcutEnabled, updateSlashShortcut };
}
