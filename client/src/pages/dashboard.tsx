import { useState } from "react";
import { Plus, Activity as ActivityIcon, Play, Pause } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CommandInterface } from "@/components/command-interface";
import { MetricsCards } from "@/components/metrics-cards";
import { CompanyCard } from "@/components/company-card";
import { ActivityFeed } from "@/components/activity-feed";
import { TaskCenter } from "@/components/task-center";
import { CompanyCreationModal } from "@/components/company-creation-modal";
import { AgentDetailSidebar } from "@/components/agent-detail-sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import type { Company, Agent, Activity, Memory } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";

interface WorkerStatus {
  running: boolean;
  processing: boolean;
  pendingTasks: number;
}

export default function Dashboard() {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);

  const { data: companies = [], isLoading: companiesLoading } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const { data: agents = [], isLoading: agentsLoading } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const { data: activities = [], isLoading: activitiesLoading } = useQuery<Activity[]>({
    queryKey: ["/api/activities"],
  });

  const { data: memories = [] } = useQuery<Memory[]>({
    queryKey: ["/api/memories"],
  });

  const { data: workerStatus } = useQuery<WorkerStatus>({
    queryKey: ["/api/worker/status"],
    refetchInterval: 5000,
  });

  const isLoading = companiesLoading || agentsLoading;

  const processingAgents = agents.filter(a => a.status === "processing");

  const handleStatusChange = async (companyId: string, status: string) => {
    await apiRequest("PATCH", `/api/companies/${companyId}`, { status });
    queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
    queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
  };

  const getCompanyAgents = (companyId: string) => 
    agents.filter(a => a.companyId === companyId);

  const activeAgentsCount = agents.filter(a => a.status === "active" || a.status === "processing").length;
  const tasksCompleted = activities.filter(a => a.activityType === "task").length;

  const selectedAgentCompany = selectedAgent 
    ? companies.find(c => c.id === selectedAgent.companyId) 
    : null;

  return (
    <div className="flex-1 overflow-auto">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">
              Board Dashboard
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage your AI-powered startup portfolio
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border" data-testid="worker-status">
              {workerStatus?.running ? (
                <>
                  <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs font-medium">Agents Active</span>
                </>
              ) : (
                <>
                  <div className="h-2 w-2 rounded-full bg-yellow-500" />
                  <span className="text-xs font-medium">Agents Idle</span>
                </>
              )}
              {workerStatus?.processing && (
                <Badge variant="secondary" className="text-xs">Processing</Badge>
              )}
              {(workerStatus?.pendingTasks ?? 0) > 0 && (
                <Badge variant="outline" className="text-xs">{workerStatus?.pendingTasks} pending</Badge>
              )}
            </div>
            {processingAgents.length > 0 && (
              <div className="flex items-center gap-2" data-testid="processing-agents">
                <ActivityIcon className="h-4 w-4 text-blue-500 animate-spin" />
                <span className="text-xs text-muted-foreground">
                  {processingAgents.map(a => a.name.split(' ')[0]).join(', ')} working...
                </span>
              </div>
            )}
            <Button onClick={() => setShowCreateModal(true)} data-testid="button-new-company">
              <Plus className="mr-2 h-4 w-4" />
              New Company
            </Button>
          </div>
        </div>

        <CommandInterface />

        <MetricsCards
          companiesCount={companies.length}
          agentsCount={agents.length}
          tasksCompleted={tasksCompleted}
          activeAgents={activeAgentsCount}
          isLoading={isLoading}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">Active Companies</h2>
              <span className="text-sm text-muted-foreground">
                {companies.length} total
              </span>
            </div>
            
            {isLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-48 rounded-lg" />
                ))}
              </div>
            ) : companies.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed rounded-lg">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
                  <Plus className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium">No companies yet</p>
                <p className="text-xs text-muted-foreground mt-1 mb-4">
                  Create your first company or use the command interface
                </p>
                <Button variant="outline" onClick={() => setShowCreateModal(true)}>
                  Create Company
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {companies.map((company) => (
                  <CompanyCard
                    key={company.id}
                    company={company}
                    agents={getCompanyAgents(company.id)}
                    onStatusChange={handleStatusChange}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-1 space-y-4">
            <TaskCenter agents={agents} companies={companies} />
            <ActivityFeed
              activities={activities.slice(0, 15)}
              agents={agents}
              companies={companies}
              isLoading={activitiesLoading}
              maxHeight="350px"
            />
          </div>
        </div>
      </div>

      <CompanyCreationModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />

      <AgentDetailSidebar
        agent={selectedAgent}
        company={selectedAgentCompany}
        activities={activities}
        memories={memories}
        open={!!selectedAgent}
        onClose={() => setSelectedAgent(null)}
      />
    </div>
  );
}
