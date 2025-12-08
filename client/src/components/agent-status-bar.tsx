import { Bot, Loader2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Agent } from "@shared/schema";

interface AgentStatusBarProps {
  agents: Agent[];
  onAgentClick?: (agent: Agent) => void;
}

const statusColors: Record<string, string> = {
  active: "bg-status-online",
  processing: "bg-status-away",
  idle: "bg-status-offline",
};

const roleColors: Record<string, string> = {
  CEO: "bg-chart-1",
  CFO: "bg-chart-2",
  LEGAL: "bg-chart-3",
  HR: "bg-chart-4",
  CTO: "bg-chart-5",
  CMO: "bg-primary",
  COO: "bg-secondary-foreground",
};

export function AgentStatusBar({ agents, onAgentClick }: AgentStatusBarProps) {
  if (agents.length === 0) {
    return (
      <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
        <Bot className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">No agents assigned</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {agents.map((agent) => (
        <Tooltip key={agent.id}>
          <TooltipTrigger asChild>
            <button
              onClick={() => onAgentClick?.(agent)}
              className="flex items-center gap-2 p-2 rounded-lg hover-elevate active-elevate-2 transition-colors cursor-pointer"
              data-testid={`agent-status-${agent.id}`}
            >
              <div className="relative">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className={`text-xs text-white ${roleColors[agent.role] || "bg-muted"}`}>
                    {agent.role.slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                <div 
                  className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background ${statusColors[agent.status]}`}
                />
              </div>
              <div className="text-left">
                <p className="text-xs font-medium leading-none">{agent.name}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{agent.role}</p>
              </div>
              {agent.status === "processing" && (
                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <div className="text-xs">
              <p className="font-medium">{agent.name}</p>
              <p className="text-muted-foreground capitalize">{agent.status}</p>
            </div>
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

interface AgentGridProps {
  agents: Agent[];
  onAgentClick?: (agent: Agent) => void;
}

export function AgentGrid({ agents, onAgentClick }: AgentGridProps) {
  if (agents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
          <Bot className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium">No agents yet</p>
        <p className="text-xs text-muted-foreground mt-1">
          Create a company to assign agents
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {agents.map((agent) => (
        <button
          key={agent.id}
          onClick={() => onAgentClick?.(agent)}
          className="flex items-center gap-3 p-4 rounded-lg border bg-card hover-elevate active-elevate-2 transition-all text-left"
          data-testid={`agent-card-${agent.id}`}
        >
          <div className="relative">
            <Avatar className="h-10 w-10">
              <AvatarFallback className={`text-sm text-white ${roleColors[agent.role] || "bg-muted"}`}>
                {agent.role.slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            <div 
              className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card ${statusColors[agent.status]}`}
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{agent.name}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                {agent.role}
              </Badge>
              {agent.status === "processing" && (
                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
              )}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
