import { X, Bot, Building2, Clock, Brain, Zap, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Agent, Activity, Memory, Company } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

interface AgentDetailSidebarProps {
  agent: Agent | null;
  company?: Company | null;
  activities?: Activity[];
  memories?: Memory[];
  open: boolean;
  onClose: () => void;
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

export function AgentDetailSidebar({
  agent,
  company,
  activities = [],
  memories = [],
  open,
  onClose,
}: AgentDetailSidebarProps) {
  if (!agent) return null;

  const agentActivities = activities.filter(a => a.agentId === agent.id).slice(0, 5);
  const agentMemories = memories.filter(m => m.agentId === agent.id).slice(0, 5);

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent className="w-full sm:max-w-md p-0">
        <SheetHeader className="p-6 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Avatar className="h-12 w-12">
                  <AvatarFallback className={`text-lg text-white ${roleColors[agent.role] || "bg-muted"}`}>
                    {agent.role.slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                <div 
                  className={`absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-2 border-background ${statusColors[agent.status]}`}
                />
              </div>
              <div>
                <SheetTitle className="text-left">{agent.name}</SheetTitle>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs uppercase tracking-wide">
                    {agent.role}
                  </Badge>
                  <span className="text-xs text-muted-foreground capitalize">{agent.status}</span>
                </div>
              </div>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="h-[calc(100vh-140px)]">
          <div className="p-6 pt-0 space-y-6">
            {company && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{company.name}</span>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  Created {formatDistanceToNow(new Date(agent.createdAt), { addSuffix: true })}
                </span>
              </div>
            </div>

            {agent.capabilities && (agent.capabilities as string[]).length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <Zap className="h-4 w-4" />
                  Capabilities
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(agent.capabilities as string[]).map((cap, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {cap}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <Separator />

            <div className="space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Recent Actions
              </h4>
              {agentActivities.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No recent actions
                </p>
              ) : (
                <div className="space-y-2">
                  {agentActivities.map((activity) => (
                    <div key={activity.id} className="p-3 rounded-lg bg-muted/30 space-y-1">
                      <p className="text-sm font-medium leading-tight">{activity.title}</p>
                      {activity.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {activity.description}
                        </p>
                      )}
                      <p className="text-[10px] text-muted-foreground">
                        {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            <div className="space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Brain className="h-4 w-4" />
                Memory Snippets
              </h4>
              {agentMemories.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No memories stored yet
                </p>
              ) : (
                <div className="space-y-2">
                  {agentMemories.map((memory) => (
                    <div key={memory.id} className="p-3 rounded-lg bg-muted/30 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {memory.memoryType}
                        </p>
                        <Badge variant="outline" className="text-[10px]">
                          {memory.importance}/10
                        </Badge>
                      </div>
                      <p className="text-sm">{memory.key}</p>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {memory.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
