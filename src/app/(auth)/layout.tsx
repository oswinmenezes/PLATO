import { SiteHeader } from "@/components/site-header";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader showAuthLinks={false} />
      <main className="flex flex-1 items-center justify-center px-5 py-10 sm:py-14">
        {children}
      </main>
    </>
  );
}
