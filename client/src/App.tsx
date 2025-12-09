import { createContext, useContext } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme";
import { ThemeToggle } from "@/components/theme-toggle";
import { MobileViewProvider } from "@/lib/mobile-view";
import { MobileToggle } from "@/components/mobile-toggle";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { useWebSocket, type ConnectionStatus } from "@/hooks/use-websocket";
import { ConnectionStatusIndicator } from "@/components/connection-status";

import Dashboard from "@/pages/dashboard";
import Companies from "@/pages/companies";
import Agents from "@/pages/agents";
import Activity from "@/pages/activity";
import Memory from "@/pages/memory";
import Improvements from "@/pages/improvements";
import Analytics from "@/pages/analytics";
import Marketing from "@/pages/marketing";
import Accounting from "@/pages/accounting";
import Calendar from "@/pages/calendar";
import Knowledge from "@/pages/knowledge";
import Files from "@/pages/files";
import Development from "@/pages/development";
import BoardRoom from "@/pages/board-room";
import Settings from "@/pages/settings";
import NotFound from "@/pages/not-found";

// Context for WebSocket connection status
interface WebSocketContextValue {
  connectionStatus: ConnectionStatus;
  reconnect: () => void;
}

const WebSocketContext = createContext<WebSocketContextValue>({
  connectionStatus: "disconnected",
  reconnect: () => {},
});

export const useWebSocketContext = () => useContext(WebSocketContext);

// Component that initializes WebSocket connection and provides connection status
function WebSocketInitializer({ children }: { children: React.ReactNode }) {
  const { connectionStatus, reconnect } = useWebSocket();
  return (
    <WebSocketContext.Provider value={{ connectionStatus, reconnect }}>
      {children}
    </WebSocketContext.Provider>
  );
}

// Header component that shows connection status
function HeaderConnectionStatus() {
  const { connectionStatus, reconnect } = useWebSocketContext();
  return <ConnectionStatusIndicator status={connectionStatus} onReconnect={reconnect} />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/companies" component={Companies} />
      <Route path="/companies/:id" component={Companies} />
      <Route path="/agents" component={Agents} />
      <Route path="/activity" component={Activity} />
      <Route path="/memory" component={Memory} />
      <Route path="/improvements" component={Improvements} />
      <Route path="/analytics" component={Analytics} />
      <Route path="/marketing" component={Marketing} />
      <Route path="/accounting" component={Accounting} />
      <Route path="/calendar" component={Calendar} />
      <Route path="/knowledge" component={Knowledge} />
      <Route path="/files" component={Files} />
      <Route path="/development" component={Development} />
      <Route path="/board-room" component={BoardRoom} />
      <Route path="/settings" component={Settings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <MobileViewProvider>
          <TooltipProvider>
            <WebSocketInitializer>
              <SidebarProvider style={sidebarStyle as React.CSSProperties}>
                <div className="flex h-screen w-full">
                  <AppSidebar />
                  <SidebarInset className="flex flex-col flex-1">
                    <header className="flex h-14 items-center justify-between gap-4 border-b px-4 shrink-0">
                      <SidebarTrigger data-testid="button-sidebar-toggle" />
                      <div className="flex items-center gap-2">
                        <HeaderConnectionStatus />
                        <MobileToggle />
                        <ThemeToggle />
                      </div>
                    </header>
                    <main className="flex-1 overflow-hidden">
                      <Router />
                    </main>
                  </SidebarInset>
                </div>
              </SidebarProvider>
              <Toaster />
            </WebSocketInitializer>
          </TooltipProvider>
        </MobileViewProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
