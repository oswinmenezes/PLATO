"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { Directory } from "@/modules/gamification/discovery";
import { searchStudentsAction } from "./actions";
import { PeopleList } from "./people-list";

export function PeopleBrowser({ initial, canFollow }: { initial: Directory; canFollow: boolean }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Directory | null>(initial);
  const [pending, start] = useTransition();
  const request = useRef(0);
  const [searched, setSearched] = useState("");

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const timer = setTimeout(() => {
      const id = ++request.current;
      start(async () => {
        const next = await searchStudentsAction(q);
        if (id === request.current) {
          setSearched(q);
          setResults(next);
        }
      });
    }, 250);
    return () => {
      clearTimeout(timer);
      request.current++;
    };
  }, [query]);

  const searching = query.trim() !== searched;

  const clear = () => {
    request.current += 1;
    setQuery("");
    setSearched("");
    setResults(initial);
  };

  return (
    <>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            if (!next.trim()) {
              request.current += 1;
              setResults(initial);
              setSearched("");
            }
          }}
          maxLength={100}
          placeholder="Search students by name..."
          aria-label="Search students by name"
          autoComplete="off"
          className="h-12 pr-12 pl-12 text-base"
        />
        {query && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-2 -translate-y-1/2"
            onClick={clear}
            aria-label="Clear search"
          >
            <XIcon />
          </Button>
        )}
      </div>

      <div className="flex min-h-5 items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {searching
            ? "Searching…"
            : !results
              ? "Search unavailable"
              : query.trim()
                ? `${results.people.length} ${results.people.length === 1 ? "student" : "students"} ${results.more ? "shown" : "found"}`
                : "Top students by XP. Search by name to find someone."}
        </span>
        {pending && <Spinner className="size-3.5" aria-label="Searching" />}
      </div>

      {searching ? null : results ? (
        <PeopleList results={results.people} query={query} canFollow={canFollow} />
      ) : (
        <p role="alert">Could not load students. Try another search.</p>
      )}
      {!searching && results?.more && (
        <Button
          variant="outline"
          disabled={pending || searched !== query.trim()}
          className="mx-auto"
          onClick={() => {
            const id = ++request.current;
            start(async () => {
              const next = await searchStudentsAction(query, results.people.length);
              if (id === request.current)
                setResults(
                  next ? { people: [...results.people, ...next.people], more: next.more } : null,
                );
            });
          }}
        >
          Show more students
        </Button>
      )}
    </>
  );
}
