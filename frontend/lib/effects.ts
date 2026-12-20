"use client";

import { useSyncExternalStore } from "react";

const LEGACY_KEY = "ambient-effects";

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
    const value = window.localStorage.getItem(key);
    if (value === "off") return false;
    if (value === "on") return true;
    return window.localStorage.getItem(LEGACY_KEY) !== "off";
  }

  function setEnabled(enabled: boolean) {
    window.localStorage.setItem(key, enabled ? "on" : "off");
    window.dispatchEvent(new Event(changeEvent));
  }

  return { subscribe, getSnapshot, setEnabled };
}

const snowStore = createEffectStore("ambient-effects-snow");
const leavesStore = createEffectStore("ambient-effects-leaves");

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

export function useLeavesEnabled() {
  return useSyncExternalStore(
    leavesStore.subscribe,
    leavesStore.getSnapshot,
    getServerSnapshot,
  );
}

export function setSnowEnabled(enabled: boolean) {
  snowStore.setEnabled(enabled);
}

export function setLeavesEnabled(enabled: boolean) {
  leavesStore.setEnabled(enabled);
}
