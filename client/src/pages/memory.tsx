import { useState } from "react";
import { Brain, Search, Building2, Bot, Tag } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Company, Agent, Memory } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

const memoryTypeColors: Record<string, string> = {
  decision: "bg-chart-1",
  learning: "bg-chart-2",
  context: "bg-chart-3",
  preference: "bg-chart-4",
};

export default function MemoryPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTab, setSelectedTab] = useState("all");

  const { data: memories = [], isLoading } = useQuery<Memory[]>({
    queryKey: ["/api/memories"],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const getAgent = (agentId: string | null) => agents.find((a) => a.id === agentId);
  const getCompany = (companyId: string | null) => companies.find((c) => c.id === companyId);

  const filteredMemories = memories.filter((memory) => {
    const matchesSearch =
      memory.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
      memory.content.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (selectedTab === "all") return matchesSearch;
    if (selectedTab === "company") return matchesSearch && memory.companyId && !memory.agentId;
    if (selectedTab === "agent") return matchesSearch && memory.agentId;
    if (selectedTab === "global") return matchesSearch && !memory.companyId && !memory.agentId;
    return matchesSearch;
  });

  const allTags = Array.from(new Set(memories.flatMap((m) => (m.tags as string[]) || [])));

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">
            Memory
          </h1>
          <p className="text-sm text-muted-foreground">
            Persistent memory storage for agents and companies
          </p>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search memories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search-memory"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Total Memories</p>
                <Brain className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold mt-1">{memories.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Agent Memories</p>
                <Bot className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold mt-1">
                {memories.filter((m) => m.agentId).length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Company Memories</p>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold mt-1">
                {memories.filter((m) => m.companyId && !m.agentId).length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Unique Tags</p>
                <Tag className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold mt-1">{allTags.length}</p>
            </CardContent>
          </Card>
        </div>

        <Tabs value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList>
            <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
            <TabsTrigger value="agent" data-testid="tab-agent">By Agent</TabsTrigger>
            <TabsTrigger value="company" data-testid="tab-company">By Company</TabsTrigger>
            <TabsTrigger value="global" data-testid="tab-global">Global</TabsTrigger>
          </TabsList>

          <TabsContent value={selectedTab} className="mt-4">
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-32 rounded-lg" />
                ))}
              </div>
            ) : filteredMemories.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed rounded-lg">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
                  <Brain className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-lg font-medium">No memories found</p>
                <p className="text-sm text-muted-foreground mt-1 max-w-md">
                  {memories.length === 0
                    ? "Memories will be created as agents make decisions and learn."
                    : "Try adjusting your search."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredMemories.map((memory) => {
                  const agent = getAgent(memory.agentId);
                  const company = getCompany(memory.companyId);

                  return (
                    <Card key={memory.id} data-testid={`card-memory-${memory.id}`}>
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <div className={`h-2 w-2 rounded-full ${memoryTypeColors[memory.memoryType] || "bg-muted"}`} />
                            <span className="text-xs text-muted-foreground uppercase tracking-wide">
                              {memory.memoryType}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Importance</span>
                            <Progress value={(memory.importance || 5) * 10} className="w-16 h-2" />
                            <span className="text-xs font-medium">{memory.importance}/10</span>
                          </div>
                        </div>

                        <div>
                          <p className="font-medium">{memory.key}</p>
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-3">
                            {memory.content}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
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
                          {((memory.tags as string[]) || []).slice(0, 3).map((tag, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>

                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(memory.createdAt), { addSuffix: true })}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </ScrollArea>
  );
}
