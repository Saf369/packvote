import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardTopbar } from "@/components/dashboard/dashboard-topbar";
import { Container } from "@/components/shared/container";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-muted/25 lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      <DashboardSidebar />
      <div className="flex min-h-dvh flex-col">
        <DashboardTopbar />
        <main id="main-content" className="flex-1">
          <Container className="max-w-6xl py-8 sm:py-10">{children}</Container>
        </main>
      </div>
    </div>
  );
}
