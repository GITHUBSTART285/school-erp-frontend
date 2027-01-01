"use client";

import { useSyncExternalStore } from "react";

const subscribeClock = (onStoreChange: () => void) => {
  const timer = setInterval(onStoreChange, 1000);
  return () => clearInterval(timer);
};
const getClockSnapshot = () => Math.floor(Date.now() / 1000);
const getClockServerSnapshot = () => null;

export function LiveClock() {
  const timestamp = useSyncExternalStore(
    subscribeClock,
    getClockSnapshot,
    getClockServerSnapshot,
  );
  if (timestamp === null) return null;

  const now = new Date(timestamp * 1000);
  return (
    <div className="hidden text-right text-xs leading-tight xl:block">
      <p className="font-semibold">
        {now.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        })}
      </p>
      <p className="text-muted-foreground">{now.toLocaleTimeString("en-IN")}</p>
    </div>
  );
}
