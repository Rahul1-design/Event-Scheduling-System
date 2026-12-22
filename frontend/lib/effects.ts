"use client";

import { useSyncExternalStore } from "react";

function createEffectStore(key: string) {
  const changeEvent = `${key}-change`;

  function subscribe(callback: () => void) {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) callback();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(changeEvent, callback);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(changeEvent, callback);
    };
  }

  function getSnapshot() {
    return window.localStorage.getItem(key) === "on";
  }

  function setEnabled(enabled: boolean) {
    window.localStorage.setItem(key, enabled ? "on" : "off");
    window.dispatchEvent(new Event(changeEvent));
  }

  return { subscribe, getSnapshot, setEnabled };
}

const snowStore = createEffectStore("ambient-effects-snow");

function getServerSnapshot() {
  return false;
}

export function useSnowEnabled() {
  return useSyncExternalStore(
    snowStore.subscribe,
    snowStore.getSnapshot,
    getServerSnapshot,
  );
}

export function setSnowEnabled(enabled: boolean) {
  snowStore.setEnabled(enabled);
}
