import { SiteHeader } from "@/components/site-header";

/** Auth screens: simple top header, centered content. No dashboard sidebar. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader showAuthLinks={false} />
      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center">
        {children}
      </main>
    </>
  );
}
