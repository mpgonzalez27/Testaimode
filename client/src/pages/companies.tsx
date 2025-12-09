import { useState } from "react";
import { Link, useParams } from "wouter";
import { Plus, ArrowLeft, Building2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { CompanyCard } from "@/components/company-card";
import { CompanyCreationModal } from "@/components/company-creation-modal";
import { AgentGrid } from "@/components/agent-status-bar";
import { ActivityFeed } from "@/components/activity-feed";
import { AgentDetailSidebar } from "@/components/agent-detail-sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Company, Agent, Activity, Memory } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { formatDistanceToNow } from "date-fns";

function CompanyList() {
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { data: companies = [], isLoading } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const handleStatusChange = async (companyId: string, status: string) => {
    await apiRequest("PATCH", `/api/companies/${companyId}`, { status });
    queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
    queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
  };

  const getCompanyAgents = (companyId: string) =>
    agents.filter((a) => a.companyId === companyId);

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">
              Companies
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage your startup portfolio
            </p>
          </div>
          <Button onClick={() => setShowCreateModal(true)} data-testid="button-new-company">
            <Plus className="mr-2 h-4 w-4" />
            New Company
          </Button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-48 rounded-lg" />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-lg">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
              <Building2 className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-lg font-medium">No companies yet</p>
            <p className="text-sm text-muted-foreground mt-1 mb-6 max-w-md">
              Create your first AI-powered company to get started building your startup portfolio.
            </p>
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Company
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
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

      <CompanyCreationModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />
    </ScrollArea>
  );
}

function CompanyDetail({ id }: { id: string }) {
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);

  const { data: company, isLoading: companyLoading } = useQuery<Company>({
    queryKey: ["/api/companies", id],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const { data: activities = [] } = useQuery<Activity[]>({
    queryKey: ["/api/activities"],
  });

  const { data: memories = [] } = useQuery<Memory[]>({
    queryKey: ["/api/memories"],
  });

  const companyAgents = agents.filter((a) => a.companyId === id);
  const companyActivities = activities.filter((a) => a.companyId === id);

  if (companyLoading) {
    return (
      <div className="flex-1 overflow-auto p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="flex-1 overflow-auto p-6">
        <div className="text-center py-24">
          <p className="text-lg font-medium">Company not found</p>
          <Link href="/companies">
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Companies
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6">
        <div className="flex items-start gap-4">
          <Link href="/companies">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-company-name">
                {company.name}
              </h1>
              <Badge variant={company.status === "active" ? "default" : "secondary"}>
                {company.status}
              </Badge>
            </div>
            {company.industry && (
              <p className="text-sm text-muted-foreground mt-1">{company.industry}</p>
            )}
          </div>
        </div>

        {company.description && (
          <Card>
            <CardContent className="p-4">
              <p className="text-sm">{company.description}</p>
              <p className="text-xs text-muted-foreground mt-2">
                Created {formatDistanceToNow(new Date(company.createdAt), { addSuffix: true })}
              </p>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="agents" className="space-y-4">
          <TabsList>
            <TabsTrigger value="agents" data-testid="tab-agents">
              Agents ({companyAgents.length})
            </TabsTrigger>
            <TabsTrigger value="activity" data-testid="tab-activity">
              Activity ({companyActivities.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="agents" className="space-y-4">
            <AgentGrid agents={companyAgents} onAgentClick={setSelectedAgent} />
          </TabsContent>

          <TabsContent value="activity">
            <ActivityFeed
              activities={companyActivities}
              agents={companyAgents}
              companies={[company]}
              maxHeight="600px"
            />
          </TabsContent>
        </Tabs>
      </div>

      <AgentDetailSidebar
        agent={selectedAgent}
        company={company}
        activities={activities}
        memories={memories}
        open={!!selectedAgent}
        onClose={() => setSelectedAgent(null)}
      />
    </ScrollArea>
  );
}

export default function Companies() {
  const params = useParams<{ id?: string }>();

  if (params.id) {
    return <CompanyDetail id={params.id} />;
  }

  return <CompanyList />;
}
