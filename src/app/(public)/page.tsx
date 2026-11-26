import {
  CircleXIcon,
  ClockIcon,
  FlameIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// Phase 0 placeholder: confirms the theme tokens in light and dark mode.
// Replaced by the real landing page in Phase 2.
export default function Home() {
  return (
    <>
      <header className="flex h-14 items-center justify-between border-b px-4 sm:px-6">
        <span className="font-semibold tracking-tight">PLATO</span>
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <div>
          <h1 className="text-2xl font-semibold">Setup complete</h1>
          <p className="text-muted-foreground">
            Theme preview. Toggle light and dark mode in the header.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Status badges</CardTitle>
            <CardDescription>Always icon + label, never color alone.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Badge>
              <ShieldCheckIcon /> Verified
            </Badge>
            <Badge variant="outline" className="border-warning text-warning">
              <ClockIcon /> Pending
            </Badge>
            <Badge variant="destructive">
              <CircleXIcon /> Rejected
            </Badge>
            <Badge className="bg-xp text-xp-foreground">
              <FlameIcon /> 7-day streak
            </Badge>
            <Badge variant="outline">
              <SparklesIcon /> AI-generated
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Buttons and chart tokens</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="destructive">Destructive</Button>
            </div>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-8 flex-1 rounded-md"
                  style={{ background: `var(--chart-${n})` }}
                  title={`--chart-${n}`}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
