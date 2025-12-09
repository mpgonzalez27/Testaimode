import { Wifi, WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ConnectionStatus } from "@/hooks/use-websocket";

interface ConnectionStatusIndicatorProps {
  status: ConnectionStatus;
  onReconnect?: () => void;
}

export function ConnectionStatusIndicator({ status, onReconnect }: ConnectionStatusIndicatorProps) {
  if (status === "connected") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-green-500/10 text-green-600 dark:text-green-400">
            <Wifi className="h-3.5 w-3.5" />
            <span className="text-xs font-medium hidden sm:inline">Live</span>
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p>Real-time updates active</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  if (status === "connecting") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-yellow-500/10 text-yellow-600 dark:text-yellow-400">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span className="text-xs font-medium hidden sm:inline">Connecting</span>
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p>Establishing connection...</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  if (status === "failed") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            onClick={onReconnect}
            className="flex items-center gap-1.5 px-2 py-1 h-auto bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20"
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span className="text-xs font-medium hidden sm:inline">Offline</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Connection failed. Click to retry.</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted text-muted-foreground">
          <WifiOff className="h-3.5 w-3.5" />
          <span className="text-xs font-medium hidden sm:inline">Offline</span>
        </div>
      </TooltipTrigger>
      <TooltipContent>
        <p>Disconnected from server</p>
      </TooltipContent>
    </Tooltip>
  );
}
