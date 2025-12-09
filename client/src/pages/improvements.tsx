import { useState } from "react";
import { Lightbulb, Search, Bot, Building2, CheckCircle, XCircle, Clock, Sparkles, RefreshCw } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Company, Agent, Improvement } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const priorityColors: Record<string, string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-chart-4 text-white",
  high: "bg-chart-1 text-white",
  critical: "bg-destructive text-destructive-foreground",
};

const statusIcons: Record<string, React.ReactNode> = {
  suggested: <Clock className="h-4 w-4" />,
  reviewing: <Clock className="h-4 w-4" />,
  approved: <CheckCircle className="h-4 w-4" />,
  implemented: <CheckCircle className="h-4 w-4" />,
  rejected: <XCircle className="h-4 w-4" />,
};

export default function ImprovementsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const { toast } = useToast();

  const { data: improvements = [], isLoading } = useQuery<Improvement[]>({
    queryKey: ["/api/improvements"],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/improvements/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/improvements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Status updated" });
    },
  });

  const generateImprovements = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/improvements/generate", { method: "POST" });
      if (!response.ok) throw new Error("Failed to generate improvements");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/improvements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: data.message || "Improvements generated" });
    },
    onError: () => {
      toast({ title: "Failed to generate improvements", variant: "destructive" });
    },
  });

  const getAgent = (agentId: string | null) => agents.find((a) => a.id === agentId);
  const getCompany = (companyId: string | null) => companies.find((c) => c.id === companyId);

  const filteredImprovements = improvements.filter((improvement) => {
    const matchesSearch =
      improvement.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      improvement.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || improvement.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || improvement.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  });

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">
              Improvements
            </h1>
            <p className="text-sm text-muted-foreground">
              System improvement suggestions from agents
            </p>
          </div>
          <Button
            onClick={() => generateImprovements.mutate()}
            disabled={generateImprovements.isPending || agents.length === 0}
            data-testid="button-generate-improvements"
          >
            {generateImprovements.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate Insights
              </>
            )}
          </Button>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search improvements..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search-improvements"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px]" data-testid="select-status-filter">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="suggested">Suggested</SelectItem>
              <SelectItem value="reviewing">Reviewing</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="implemented">Implemented</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[160px]" data-testid="select-priority-filter">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-32 rounded-lg" />
            ))}
          </div>
        ) : filteredImprovements.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-lg">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
              <Lightbulb className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-lg font-medium">No improvements found</p>
            <p className="text-sm text-muted-foreground mt-1 max-w-md">
              {improvements.length === 0
                ? "Agents will suggest improvements as they identify optimization opportunities."
                : "Try adjusting your filters."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredImprovements.map((improvement) => {
              const agent = getAgent(improvement.agentId);
              const company = getCompany(improvement.companyId);

              return (
                <Card key={improvement.id} data-testid={`card-improvement-${improvement.id}`}>
                  <CardContent className="p-4">
                    <div className="flex gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <Lightbulb className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium">{improvement.title}</p>
                              <Badge className={priorityColors[improvement.priority]}>
                                {improvement.priority}
                              </Badge>
                              <Badge variant="outline" className="gap-1">
                                {statusIcons[improvement.status]}
                                {improvement.status}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                              {improvement.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 flex-wrap">
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="text-xs capitalize">
                              {improvement.category}
                            </Badge>
                            {agent && (
                              <Badge variant="outline" className="text-xs gap-1">
                                <Bot className="h-3 w-3" />
                                {agent.name}
                              </Badge>
                            )}
                            {company && (
                              <Badge variant="outline" className="text-xs gap-1">
                                <Building2 className="h-3 w-3" />
                                {company.name}
                              </Badge>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(improvement.createdAt), { addSuffix: true })}
                            </span>
                          </div>

                          {improvement.status === "suggested" && (
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => updateStatus.mutate({ id: improvement.id, status: "rejected" })}
                                data-testid={`button-reject-${improvement.id}`}
                              >
                                Reject
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => updateStatus.mutate({ id: improvement.id, status: "approved" })}
                                data-testid={`button-approve-${improvement.id}`}
                              >
                                Approve
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </ScrollArea>
  );
}
