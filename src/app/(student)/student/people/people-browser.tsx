"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { StudentResult } from "@/modules/gamification/service";
import { searchStudentsAction } from "./actions";
import { PeopleList } from "./people-list";

export function PeopleBrowser({ initial }: { initial: StudentResult[] }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(initial);
  const [pending, start] = useTransition();
  const request = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const timer = setTimeout(() => {
      const id = ++request.current;
      start(async () => {
        const next = await searchStudentsAction(q);
        if (id === request.current) setResults(next);
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const clear = () => {
    request.current += 1;
    setQuery("");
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
            }
          }}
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
          {query.trim()
            ? `${results.length} ${results.length === 1 ? "student" : "students"} found`
            : "Top students by XP. Search by name to find someone."}
        </span>
        {pending && <Spinner className="size-3.5" aria-label="Searching" />}
      </div>

      <PeopleList results={results} query={query} />
    </>
  );
}
