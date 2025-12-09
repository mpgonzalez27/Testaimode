import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { BookOpen, Plus, Share2, Star, TrendingUp, Search, Tag, Lightbulb, FileText, Target, Sparkles } from "lucide-react";
import type { KnowledgeEntry, Company, Agent } from "@shared/schema";

const categories = ["strategy", "process", "insight", "best_practice"] as const;

const categoryIcons: Record<string, typeof Lightbulb> = {
  strategy: Target,
  process: FileText,
  insight: Lightbulb,
  best_practice: Sparkles
};

const categoryColors: Record<string, string> = {
  strategy: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  process: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  insight: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  best_practice: "bg-green-500/10 text-green-600 dark:text-green-400"
};

export default function KnowledgePage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [showSharedOnly, setShowSharedOnly] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newEntry, setNewEntry] = useState({
    title: "",
    content: "",
    category: "insight" as typeof categories[number],
    tags: "",
    companyId: "",
    isShared: false
  });

  const { data: entries = [], isLoading } = useQuery<KnowledgeEntry[]>({
    queryKey: ["/api/knowledge", showSharedOnly ? { shared: "true" } : {}]
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"]
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"]
  });

  const createEntryMutation = useMutation({
    mutationFn: async (data: typeof newEntry) => {
      return apiRequest("POST", "/api/knowledge", {
        ...data,
        tags: data.tags.split(",").map(t => t.trim()).filter(Boolean),
        companyId: data.companyId || null
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/knowledge"] });
      setIsCreateOpen(false);
      setNewEntry({
        title: "",
        content: "",
        category: "insight",
        tags: "",
        companyId: "",
        isShared: false
      });
      toast({ title: "Knowledge entry created" });
    },
    onError: () => {
      toast({ title: "Failed to create entry", variant: "destructive" });
    }
  });

  const updateEntryMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: string; isShared?: boolean; successScore?: number }) => {
      return apiRequest("PATCH", `/api/knowledge/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/knowledge"] });
      toast({ title: "Entry updated" });
    }
  });

  const deleteEntryMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/knowledge/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/knowledge"] });
      toast({ title: "Entry deleted" });
    }
  });

  const filteredEntries = entries.filter(entry => {
    const matchesSearch = searchTerm === "" || 
      entry.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === "all" || entry.category === filterCategory;
    const matchesShared = !showSharedOnly || entry.isShared;
    return matchesSearch && matchesCategory && matchesShared;
  });

  const topEntries = [...entries]
    .sort((a, b) => (b.successScore || 0) - (a.successScore || 0))
    .slice(0, 5);

  const entriesByCategory = categories.reduce((acc, cat) => {
    acc[cat] = entries.filter(e => e.category === cat).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6" data-testid="page-knowledge">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold" data-testid="text-title">Knowledge Base</h1>
            <p className="text-sm text-muted-foreground">Cross-company learning and best practices repository</p>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-entry">
                <Plus className="w-4 h-4 mr-2" />
                Add Knowledge
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Knowledge Entry</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Title</label>
                  <Input 
                    value={newEntry.title}
                    onChange={e => setNewEntry(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Knowledge title"
                    data-testid="input-entry-title"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Content</label>
                  <Textarea 
                    value={newEntry.content}
                    onChange={e => setNewEntry(prev => ({ ...prev, content: e.target.value }))}
                    placeholder="Describe the knowledge, insight, or best practice..."
                    rows={4}
                    data-testid="input-entry-content"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium">Category</label>
                    <Select value={newEntry.category} onValueChange={v => setNewEntry(prev => ({ ...prev, category: v as typeof categories[number] }))}>
                      <SelectTrigger data-testid="select-entry-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map(c => (
                          <SelectItem key={c} value={c}>{c.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Company</label>
                    <Select value={newEntry.companyId} onValueChange={v => setNewEntry(prev => ({ ...prev, companyId: v }))}>
                      <SelectTrigger data-testid="select-entry-company">
                        <SelectValue placeholder="Optional" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">No company</SelectItem>
                        {companies.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium">Tags (comma-separated)</label>
                  <Input 
                    value={newEntry.tags}
                    onChange={e => setNewEntry(prev => ({ ...prev, tags: e.target.value }))}
                    placeholder="marketing, growth, hiring"
                    data-testid="input-entry-tags"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium">Share Across Companies</label>
                    <p className="text-xs text-muted-foreground">Make this knowledge available to all companies</p>
                  </div>
                  <Switch 
                    checked={newEntry.isShared}
                    onCheckedChange={v => setNewEntry(prev => ({ ...prev, isShared: v }))}
                    data-testid="switch-entry-shared"
                  />
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button 
                  onClick={() => createEntryMutation.mutate(newEntry)}
                  disabled={!newEntry.title || !newEntry.content || createEntryMutation.isPending}
                  data-testid="button-submit-entry"
                >
                  {createEntryMutation.isPending ? "Creating..." : "Create Entry"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {categories.map(cat => {
          const Icon = categoryIcons[cat];
          return (
            <Card key={cat} className="cursor-pointer hover-elevate" onClick={() => setFilterCategory(filterCategory === cat ? "all" : cat)}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`p-2 rounded-md ${categoryColors[cat]}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-2xl font-semibold" data-testid={`text-count-${cat}`}>{entriesByCategory[cat] || 0}</p>
                  <p className="text-xs text-muted-foreground">{cat.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search knowledge..."
            className="pl-9"
            data-testid="input-search"
          />
        </div>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-40" data-testid="select-filter-category">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map(c => (
              <SelectItem key={c} value={c}>{c.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Switch 
            checked={showSharedOnly}
            onCheckedChange={setShowSharedOnly}
            data-testid="switch-shared-only"
          />
          <label className="text-sm">Shared only</label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-40 w-full" />
            ))
          ) : filteredEntries.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="font-medium mb-1">No Knowledge Entries</h3>
                <p className="text-sm text-muted-foreground">
                  {searchTerm || filterCategory !== "all" 
                    ? "No entries match your filters" 
                    : "Start building your knowledge base by adding entries"}
                </p>
              </CardContent>
            </Card>
          ) : (
            filteredEntries.map(entry => {
              const Icon = categoryIcons[entry.category] || Lightbulb;
              const company = companies.find(c => c.id === entry.companyId);
              const agent = agents.find(a => a.id === entry.agentId);
              const tags = Array.isArray(entry.tags) ? entry.tags : [];
              return (
                <Card key={entry.id} data-testid={`card-entry-${entry.id}`}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-md ${categoryColors[entry.category]}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-medium">{entry.title}</h3>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1 flex-wrap">
                            <span>{entry.category.replace("_", " ")}</span>
                            {company && <span>- {company.name}</span>}
                            {agent && <span>by {agent.name}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {entry.isShared && (
                          <Badge variant="outline" className="bg-blue-500/10">
                            <Share2 className="w-3 h-3 mr-1" />
                            Shared
                          </Badge>
                        )}
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => updateEntryMutation.mutate({ 
                            id: entry.id, 
                            successScore: (entry.successScore || 0) + 10 
                          })}
                          title="Rate as helpful"
                        >
                          <Star className={`w-4 h-4 ${(entry.successScore || 0) > 50 ? "fill-amber-400 text-amber-400" : ""}`} />
                        </Button>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-3">{entry.content}</p>
                    {tags.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <Tag className="w-3 h-3 text-muted-foreground" />
                        {tags.map((tag, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">{tag}</Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          Score: {entry.successScore || 0}
                        </span>
                        <span>Used {entry.usageCount || 0} times</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => updateEntryMutation.mutate({ id: entry.id, isShared: !entry.isShared })}
                        >
                          {entry.isShared ? "Unshare" : "Share"}
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="text-destructive"
                          onClick={() => deleteEntryMutation.mutate(entry.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Star className="w-4 h-4" />
                Top Knowledge
              </CardTitle>
              <CardDescription className="text-xs">Highest rated entries</CardDescription>
            </CardHeader>
            <CardContent>
              {topEntries.length === 0 ? (
                <p className="text-sm text-muted-foreground">No entries yet</p>
              ) : (
                <div className="space-y-3">
                  {topEntries.map(entry => {
                    const Icon = categoryIcons[entry.category] || Lightbulb;
                    return (
                      <div key={entry.id} className="flex items-center gap-3 p-2 rounded-md hover-elevate">
                        <div className={`p-1.5 rounded ${categoryColors[entry.category]}`}>
                          <Icon className="w-3 h-3" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{entry.title}</p>
                          <p className="text-xs text-muted-foreground">Score: {entry.successScore || 0}</p>
                        </div>
                        {entry.isShared && <Share2 className="w-3 h-3 text-blue-500" />}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-md bg-muted/30 text-center">
                  <p className="text-2xl font-semibold" data-testid="text-total-entries">{entries.length}</p>
                  <p className="text-xs text-muted-foreground">Total Entries</p>
                </div>
                <div className="p-3 rounded-md bg-muted/30 text-center">
                  <p className="text-2xl font-semibold text-blue-500" data-testid="text-shared-count">
                    {entries.filter(e => e.isShared).length}
                  </p>
                  <p className="text-xs text-muted-foreground">Shared</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      </div>
    </ScrollArea>
  );
}
