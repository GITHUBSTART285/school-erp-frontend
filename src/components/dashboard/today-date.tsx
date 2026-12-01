"use client";

import { useSyncExternalStore } from "react";

const formatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const subscribe = () => () => {};
const getSnapshot = () => formatter.format(new Date());
const getServerSnapshot = () => "";

export function TodayDate() {
  const text = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return <span suppressHydrationWarning>{text || "\u00A0"}</span>;
}