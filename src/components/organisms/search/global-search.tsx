"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

import { useCurrentUser } from "@/hooks/use-permission";
import { cn } from "@/lib/utils";
import { searchMenus } from "@/services/search/search.service";
import type { SearchResultItem } from "@/types/search/search.types";

type GlobalSearchProps = {
  className?: string;
};

export function GlobalSearch({ className }: GlobalSearchProps) {
  const router = useRouter();
  const user = useCurrentUser();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo(() => searchMenus(query, user), [query, user]);
  const safeActiveIndex =
    results.length > 0 ? Math.min(activeIndex, results.length - 1) : -1;

  useEffect(() => {
    function handleGlobalShortcut(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        if (!inputRef.current || inputRef.current.offsetParent === null) {
          return;
        }
        event.preventDefault();
        inputRef.current.focus();
        setOpen(true);
      }
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleGlobalShortcut);
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener("keydown", handleGlobalShortcut);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  function handleSelect(item: SearchResultItem) {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    inputRef.current?.blur();
    router.push(item.href);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
        return;
      }
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(Math.max(0, results.length - 1));
        return;
      }
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
      return;
    }

    if (event.key === "Enter") {
      if (open && safeActiveIndex >= 0 && results[safeActiveIndex]) {
        event.preventDefault();
        handleSelect(results[safeActiveIndex]);
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  const activeOptionId =
    open && safeActiveIndex >= 0 && results[safeActiveIndex]
      ? `${listboxId}-option-${safeActiveIndex}`
      : undefined;

  return (
    <div
      ref={containerRef}
      className={cn("relative min-w-0 max-w-xl flex-1", className)}
    >
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search menus"
          aria-expanded={open}
          aria-controls={open && results.length > 0 ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          autoComplete="off"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search menus..."
          className="h-9 w-full rounded-lg border bg-card pl-9 pr-16 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />

        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveIndex(0);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2 top-1.5 flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2 top-1.5 hidden h-6 items-center rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground lg:inline-flex">
            Ctrl+K
          </kbd>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-80 overflow-y-auto rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-md">
          {results.length === 0 ? (
            <p
              role="status"
              className="px-3 py-4 text-center text-sm text-muted-foreground"
            >
              No matching menus found
            </p>
          ) : (
            <>
              <p
                aria-hidden="true"
                className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Menus
              </p>
              <ul
                id={listboxId}
                role="listbox"
                aria-label="Menu search results"
                className="space-y-0.5"
              >
                {results.map((item, index) => {
                  const Icon = item.icon;
                  const isActive = index === safeActiveIndex;

                  return (
                    <li
                      key={item.id}
                      id={`${listboxId}-option-${index}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        handleSelect(item);
                      }}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-accent text-accent-foreground"
                          : "text-popover-foreground hover:bg-accent/60",
                      )}
                    >
                      {Icon && (
                        <Icon
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {item.title}
                      </span>
                      {item.subtitle && (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {item.subtitle}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
