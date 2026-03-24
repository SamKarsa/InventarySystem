import { useState } from "react";
import AppLayout from "./components/layout/AppLayout";
import DashboardPage from "./features/dashboard/DashboardPage";
import InventoryPage from "./features/inventory/InventoryPage";
import QuotesPage from "./features/quotes/QuotesPage";
import QuoteDetailPage from "./features/quotes/QuoteDetailPage";

export type NavPage = "dashboard" | "inventory" | "quotes";

export type NavState =
  | { page: NavPage }
  | { page: "quoteDetail"; quoteId: string };

export default function App() {
  const [nav, setNav] = useState<NavState>({ page: "dashboard" });

  function navigateTo(state: NavState) {
    setNav(state);
  }

  // Para el sidebar solo necesita saber la sección activa
  const activePage: NavPage =
    nav.page === "quoteDetail" ? "quotes" : nav.page;

  function renderPage() {
    switch (nav.page) {
      case "dashboard":
        return <DashboardPage onOpenQuote={(id) => navigateTo({ page: "quoteDetail", quoteId: id })} />;
      case "inventory":
        return <InventoryPage />;
      case "quotes":
        return <QuotesPage onOpenQuote={(id) => navigateTo({ page: "quoteDetail", quoteId: id })} />;
      case "quoteDetail":
        return (
          <QuoteDetailPage
            quoteId={nav.quoteId}
            onBack={() => navigateTo({ page: "quotes" })}
          />
        );
    }
  }

  return (
    <AppLayout activePage={activePage} onNavigate={(page) => navigateTo({ page })}>
      {renderPage()}
    </AppLayout>
  );
}