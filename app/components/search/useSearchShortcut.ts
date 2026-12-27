import { useEffect, useRef, useState } from "react";

import {
  readSlashShortcutPreference,
  saveSlashShortcutPreference,
} from "./slashShortcutPreference";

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
    setSlashShortcutEnabled(readSlashShortcutPreference());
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
    saveSlashShortcutPreference(enabled);
  }

  return { searchInput, slashShortcutEnabled, updateSlashShortcut };
}
