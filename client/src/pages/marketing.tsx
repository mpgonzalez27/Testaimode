import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Plus, 
  Sparkles, 
  FileText, 
  Mail, 
  Megaphone, 
  PenSquare,
  RefreshCw,
  Trash2,
  Building2,
  CheckCircle,
  Clock,
  Edit,
  Copy
} from "lucide-react";
import { SiLinkedin, SiFacebook, SiInstagram } from "react-icons/si";
import type { MarketingContent, Company, Agent } from "@shared/schema";

const contentTypeIcons: Record<string, typeof FileText> = {
  social_post: Megaphone,
  landing_page: FileText,
  ad_copy: PenSquare,
  email: Mail,
  blog: Edit,
};

const statusColors: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  reviewed: "bg-blue-500/10 text-blue-500",
  approved: "bg-green-500/10 text-green-500",
  published: "bg-primary/10 text-primary",
};

export default function MarketingPage() {
  const { toast } = useToast();
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<string>("");
  const [contentType, setContentType] = useState<string>("");
  const [platform, setPlatform] = useState<string>("");
  const [customPrompt, setCustomPrompt] = useState("");
  const [expandedContent, setExpandedContent] = useState<string | null>(null);

  const { data: content = [], isLoading } = useQuery<MarketingContent[]>({
    queryKey: ["/api/marketing-content"],
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const generateContent = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/marketing-content/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: selectedCompany,
          contentType,
          platform: platform || undefined,
          prompt: customPrompt || undefined,
        }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate content");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketing-content"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setIsGenerateOpen(false);
      setSelectedCompany("");
      setContentType("");
      setPlatform("");
      setCustomPrompt("");
      toast({ title: "Content generated successfully" });
    },
    onError: (error: Error) => {
      toast({ title: error.message, variant: "destructive" });
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/marketing-content/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketing-content"] });
      toast({ title: "Status updated" });
    },
  });

  const deleteContent = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/marketing-content/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/marketing-content"] });
      toast({ title: "Content deleted" });
    },
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  const getCompany = (id: string | null) => companies.find((c) => c.id === id);
  const getAgent = (id: string | null) => agents.find((a) => a.id === id);

  const companiesWithCMO = companies.filter((company) =>
    agents.some((a) => a.companyId === company.id && a.role === "CMO")
  );

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="p-6 space-y-6">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-48 rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">
              Marketing Content
            </h1>
            <p className="text-sm text-muted-foreground">
              AI-generated marketing materials for your companies
            </p>
          </div>
          <Dialog open={isGenerateOpen} onOpenChange={setIsGenerateOpen}>
            <DialogTrigger asChild>
              <Button
                disabled={companiesWithCMO.length === 0}
                data-testid="button-generate-content"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Generate Content
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Generate Marketing Content</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <label className="text-sm font-medium">Company</label>
                  <Select value={selectedCompany} onValueChange={setSelectedCompany}>
                    <SelectTrigger data-testid="select-company">
                      <SelectValue placeholder="Select company" />
                    </SelectTrigger>
                    <SelectContent>
                      {companiesWithCMO.map((company) => (
                        <SelectItem key={company.id} value={company.id}>
                          {company.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Content Type</label>
                  <Select value={contentType} onValueChange={setContentType}>
                    <SelectTrigger data-testid="select-content-type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="social_post">Social Post</SelectItem>
                      <SelectItem value="landing_page">Landing Page</SelectItem>
                      <SelectItem value="ad_copy">Ad Copy</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="blog">Blog Post</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Platform (optional)</label>
                  <Select value={platform} onValueChange={setPlatform}>
                    <SelectTrigger data-testid="select-platform">
                      <SelectValue placeholder="Select platform" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="twitter">Twitter/X</SelectItem>
                      <SelectItem value="linkedin">LinkedIn</SelectItem>
                      <SelectItem value="facebook">Facebook</SelectItem>
                      <SelectItem value="instagram">Instagram</SelectItem>
                      <SelectItem value="google_ads">Google Ads</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Additional Instructions (optional)</label>
                  <Textarea
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="E.g., Focus on sustainability, target millennials..."
                    data-testid="input-custom-prompt"
                  />
                </div>
                <Button
                  onClick={() => generateContent.mutate()}
                  disabled={!selectedCompany || !contentType || generateContent.isPending}
                  className="w-full"
                  data-testid="button-submit-generate"
                >
                  {generateContent.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Generate
                    </>
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {companiesWithCMO.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <Megaphone className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-medium mb-2">No CMO Agents Available</h3>
              <p className="text-sm text-muted-foreground">
                Create a company with a CMO agent to start generating marketing content.
              </p>
            </CardContent>
          </Card>
        )}

        {content.length === 0 && companiesWithCMO.length > 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-medium mb-2">No Marketing Content Yet</h3>
              <p className="text-sm text-muted-foreground">
                Click "Generate Content" to create your first marketing materials.
              </p>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {content.map((item) => {
            const ContentIcon = contentTypeIcons[item.contentType] || FileText;
            const company = getCompany(item.companyId);
            const agent = getAgent(item.agentId);
            const isExpanded = expandedContent === item.id;

            return (
              <Card key={item.id} data-testid={`card-content-${item.id}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10">
                        <ContentIcon className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-medium line-clamp-1">
                          {item.title}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">
                          {item.contentType.replace("_", " ")}
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary" className={statusColors[item.status]}>
                      {item.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div 
                    className={`text-sm text-muted-foreground ${isExpanded ? "" : "line-clamp-3"} cursor-pointer`}
                    onClick={() => setExpandedContent(isExpanded ? null : item.id)}
                    data-testid={`text-content-${item.id}`}
                  >
                    {item.content}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                    {company && (
                      <span className="flex items-center gap-1">
                        <Building2 className="h-3 w-3" />
                        {company.name}
                      </span>
                    )}
                    {item.platform && (
                      <Badge variant="outline" className="text-xs">
                        {item.platform}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t">
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => copyToClipboard(item.content)}
                        data-testid={`button-copy-${item.id}`}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteContent.mutate(item.id)}
                        data-testid={`button-delete-${item.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-1">
                      {item.status === "draft" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatus.mutate({ id: item.id, status: "approved" })}
                          data-testid={`button-approve-${item.id}`}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                      )}
                      {item.status === "approved" && (
                        <Button
                          size="sm"
                          onClick={() => updateStatus.mutate({ id: item.id, status: "published" })}
                          data-testid={`button-publish-${item.id}`}
                        >
                          Publish
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </ScrollArea>
  );
}
