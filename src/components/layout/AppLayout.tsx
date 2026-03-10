import type { ReactNode } from "react";
import Sidebar from "./Sidebar";

type Page = "dashboard" | "inventory" | "quotes";

const PAGE_TITLE: Record<Page, string> = {
  dashboard: "Dashboard",
  inventory: "Inventario",
  quotes: "Cotizaciones",
};

interface AppLayoutProps {
  activePage: Page;
  onNavigate: (page: Page) => void;
  children: ReactNode;
}

export default function AppLayout({ activePage, onNavigate, children }: AppLayoutProps) {
  return (
    <div className="flex h-screen w-screen bg-stone-50 overflow-hidden font-sans">
      <Sidebar activePage={activePage} onNavigate={onNavigate} />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="h-14 bg-white border-b border-stone-100 flex items-center px-6 shrink-0">
          <div className="flex items-center gap-2 text-sm text-stone-400">
            <span>App</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
            <span className="text-stone-700 font-medium">{PAGE_TITLE[activePage]}</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}