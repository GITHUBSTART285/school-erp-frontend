"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type UseUrlQuerySyncOptions = {
  debounceMs?: number;
  searchParamKey?: string;
};

/**
 * Synchronizes a debounced text search input with the current URL query string
 * using `router.replace` inside a transition, preserving back/forward history
 * and keeping other filter parameters independent.
 */
export function useUrlQuerySync({
  debounceMs = 300,
  searchParamKey = "q",
}: UseUrlQuerySyncOptions = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navPending, startNav] = useTransition();

  const paramsString = params.toString();
  const currentQ = params.get(searchParamKey) ?? "";

  const [q, setQ] = useState(currentQ);
  const [prevUrlQ, setPrevUrlQ] = useState(currentQ);
  const [lastSubmittedQ, setLastSubmittedQ] = useState<string | null>(null);

  if (currentQ !== prevUrlQ) {
    setPrevUrlQ(currentQ);
    if (currentQ === lastSubmittedQ) {
      setLastSubmittedQ(null);
    } else {
      setQ(currentQ);
    }
  }

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(paramsString);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "" || value === "all") next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      startNav(() => router.replace(qs ? `${pathname}?${qs}` : pathname));
    },
    [paramsString, pathname, router],
  );

  useEffect(() => {
    if (q === currentQ) return;
    const timer = setTimeout(() => {
      setLastSubmittedQ(q);
      updateParams({ [searchParamKey]: q, page: null });
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [q, currentQ, debounceMs, searchParamKey, updateParams]);

  const resetSearch = useCallback(
    (additionalChanges: Record<string, string | null> = {}) => {
      setLastSubmittedQ("");
      setQ("");
      updateParams({
        [searchParamKey]: null,
        ...additionalChanges,
        page: null,
      });
    },
    [searchParamKey, updateParams],
  );

  return {
    params,
    currentQ,
    q,
    setQ,
    navPending,
    updateParams,
    resetSearch,
  };
}
