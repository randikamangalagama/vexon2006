import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/Layout";

import Dashboard from "@/pages/Dashboard";
import OrdersList from "@/pages/orders/OrdersList";
import OrderNew from "@/pages/orders/OrderNew";
import OrderDetail from "@/pages/orders/OrderDetail";
import ClientsList from "@/pages/clients/ClientsList";
import ClientNew from "@/pages/clients/ClientNew";
import ClientDetail from "@/pages/clients/ClientDetail";
import CalendarView from "@/pages/CalendarView";
import Budget from "@/pages/Budget";
import MonthlyReport from "@/pages/MonthlyReport";
import Equipment from "@/pages/Equipment";
import Insights from "@/pages/Insights";
import DataManagement from "@/pages/DataManagement";
import MediaGallery from "@/pages/MediaGallery";
import Packages from "@/pages/Packages";
import SettingsPage from "@/pages/Settings";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 0, retry: 1 } },
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/orders" component={OrdersList} />
        <Route path="/orders/new" component={OrderNew} />
        <Route path="/orders/:id" component={OrderDetail} />
        <Route path="/clients" component={ClientsList} />
        <Route path="/clients/new" component={ClientNew} />
        <Route path="/clients/:id" component={ClientDetail} />
        <Route path="/calendar" component={CalendarView} />
        <Route path="/budget" component={Budget} />
        <Route path="/reports" component={MonthlyReport} />
        <Route path="/equipment" component={Equipment} />
        <Route path="/insights" component={Insights} />
        <Route path="/data" component={DataManagement} />
        <Route path="/gallery" component={MediaGallery} />
        <Route path="/packages" component={Packages} />
        <Route path="/settings" component={SettingsPage} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
