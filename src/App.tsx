import { useState } from "react";
import AppLayout from "./components/layout/AppLayout";
import InventoryPage from "./features/inventory/InventoryPage";

type Page = "dashboard" | "inventory" | "quotes";

function DashboardPage() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-xl font-semibold text-stone-800">Dashboard</h1>
      <p className="text-sm text-stone-400">Próximamente — resumen del negocio.</p>
    </div>
  );
}

function QuotesPage() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-xl font-semibold text-stone-800">Cotizaciones</h1>
      <p className="text-sm text-stone-400">Próximamente — gestión de cotizaciones.</p>
    </div>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState<Page>("dashboard");

  function renderPage() {
    switch (activePage) {
      case "dashboard":
        return <DashboardPage />;
      case "inventory":
        return <InventoryPage />;
      case "quotes":
        return <QuotesPage />;
    }
  }

  return (
    <AppLayout activePage={activePage} onNavigate={setActivePage}>
      {renderPage()}
    </AppLayout>
  );
}