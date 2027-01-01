"use client";

import { useStore } from "./store";

/** Reset every trace of the prototype in this browser. */
export async function resetAll() {
  const store = useStore.getState();
  await store.resetAll();
  store.toast({
    title: "Demo environment reset",
    body: "All companies, documents and intelligence have been cleared.",
    tone: "info",
  });
}
