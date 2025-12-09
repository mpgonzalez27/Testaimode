import { useState } from "react";
import { Bot, Building2, Search, Filter } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AgentDetailSidebar } from "@/components/agent-detail-sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Company, Agent, Activity, Memory } from "@shared/schema";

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

export default function Agents() {
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: agents = [], isLoading: agentsLoading } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const { data: activities = [] } = useQuery<Activity[]>({
    queryKey: ["/api/activities"],
  });

  const { data: memories = [] } = useQuery<Memory[]>({
    queryKey: ["/api/memories"],
  });

  const getCompany = (companyId: string) => companies.find((c) => c.id === companyId);

  const filteredAgents = agents.filter((agent) => {
    const matchesSearch =
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.role.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === "all" || agent.role === roleFilter;
    const matchesStatus = statusFilter === "all" || agent.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const uniqueRoles = Array.from(new Set(agents.map((a) => a.role)));
  const selectedAgentCompany = selectedAgent
    ? getCompany(selectedAgent.companyId)
    : null;

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">
            Agents
          </h1>
          <p className="text-sm text-muted-foreground">
            View and manage all AI agents across your companies
          </p>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search agents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search-agents"
            />
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[140px]" data-testid="select-role-filter">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              {uniqueRoles.map((role) => (
                <SelectItem key={role} value={role}>
                  {role}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]" data-testid="select-status-filter">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="processing">Processing</SelectItem>
              <SelectItem value="idle">Idle</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {agentsLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <Skeleton key={i} className="h-32 rounded-lg" />
            ))}
          </div>
        ) : filteredAgents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-lg">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
              <Bot className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-lg font-medium">No agents found</p>
            <p className="text-sm text-muted-foreground mt-1 max-w-md">
              {agents.length === 0
                ? "Create a company to add AI agents to your portfolio."
                : "Try adjusting your search or filters."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredAgents.map((agent) => {
              const company = getCompany(agent.companyId);
              return (
                <Card
                  key={agent.id}
                  className="hover-elevate cursor-pointer transition-all"
                  onClick={() => setSelectedAgent(agent)}
                  data-testid={`card-agent-${agent.id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="relative">
                        <Avatar className="h-12 w-12">
                          <AvatarFallback
                            className={`text-sm text-white ${roleColors[agent.role] || "bg-muted"}`}
                          >
                            {agent.role.slice(0, 2)}
                          </AvatarFallback>
                        </Avatar>
                        <div
                          className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card ${statusColors[agent.status]}`}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{agent.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                            {agent.role}
                          </Badge>
                          <span className="text-xs text-muted-foreground capitalize">
                            {agent.status}
                          </span>
                        </div>
                        {company && (
                          <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                            <Building2 className="h-3 w-3" />
                            <span className="truncate">{company.name}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <AgentDetailSidebar
        agent={selectedAgent}
        company={selectedAgentCompany}
        activities={activities}
        memories={memories}
        open={!!selectedAgent}
        onClose={() => setSelectedAgent(null)}
      />
    </ScrollArea>
  );
}
