import { useState, useMemo } from "react";
import { Plus, Code2, FolderCode, FileCode, Terminal, Play, CheckCircle2, AlertCircle, Clock, Loader2, ChevronRight, Eye, ExternalLink } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMobileView } from "@/lib/mobile-view";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Company, DevProject, DevFile, DevLog, Agent } from "@shared/schema";

export default function Development() {
  const [selectedProject, setSelectedProject] = useState<DevProject | null>(null);
  const [selectedFile, setSelectedFile] = useState<DevFile | null>(null);
  const [showNewProjectDialog, setShowNewProjectDialog] = useState(false);
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const { isMobileView } = useMobileView();
  const { toast } = useToast();

  const { data: projects = [], isLoading: projectsLoading } = useQuery<DevProject[]>({
    queryKey: ["/api/dev-projects"],
    refetchInterval: (query) => {
      const data = query.state.data as DevProject[] | undefined;
      const hasActiveProjects = data?.some(p => p.status === "planning" || p.status === "in_progress");
      return hasActiveProjects ? 3000 : false;
    },
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const isProjectActive = selectedProject?.status === "planning" || selectedProject?.status === "in_progress";

  const { data: files = [], isLoading: filesLoading } = useQuery<DevFile[]>({
    queryKey: ["/api/dev-projects", selectedProject?.id, "files"],
    enabled: !!selectedProject,
    refetchInterval: isProjectActive ? 3000 : false,
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery<DevLog[]>({
    queryKey: ["/api/dev-projects", selectedProject?.id, "logs"],
    enabled: !!selectedProject,
    refetchInterval: isProjectActive ? 3000 : false,
  });

  const getCompanyName = (companyId: string) => 
    companies.find(c => c.id === companyId)?.name || "Unknown";

  const getDeveloperAgent = (agentId: string | null) => 
    agentId ? agents.find(a => a.id === agentId) : null;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "text-green-500";
      case "in_progress": return "text-blue-500";
      case "planning": return "text-yellow-500";
      case "paused": return "text-orange-500";
      case "error": return "text-red-500";
      default: return "text-muted-foreground";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed": return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "in_progress": return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      case "planning": return <Clock className="h-4 w-4 text-yellow-500" />;
      case "error": return <AlertCircle className="h-4 w-4 text-red-500" />;
      default: return <Code2 className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <ScrollArea className="flex-1 h-full">
      <div className={`space-y-6 ${isMobileView ? 'p-4' : 'p-6'}`}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className={`font-semibold tracking-tight ${isMobileView ? 'text-xl' : 'text-2xl'}`} data-testid="text-page-title">
              Development
            </h1>
            {!isMobileView && (
              <p className="text-sm text-muted-foreground">
                AI-powered software development projects
              </p>
            )}
          </div>
          <Dialog open={showNewProjectDialog} onOpenChange={setShowNewProjectDialog}>
            <DialogTrigger asChild>
              <Button size={isMobileView ? "sm" : "default"} data-testid="button-new-project">
                <Plus className={`${isMobileView ? '' : 'mr-2'} h-4 w-4`} />
                {!isMobileView && "New Project"}
              </Button>
            </DialogTrigger>
            <NewProjectDialog 
              companies={companies} 
              onClose={() => setShowNewProjectDialog(false)} 
            />
          </Dialog>
        </div>

        <div className={`grid gap-6 ${isMobileView ? 'grid-cols-1' : selectedProject ? 'grid-cols-12' : 'grid-cols-1'}`}>
          <div className={selectedProject && !isMobileView ? 'col-span-4' : 'col-span-12'}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <FolderCode className="h-5 w-5" />
                  Projects
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[400px]">
                  {projectsLoading ? (
                    <div className="p-4 space-y-3">
                      {[1, 2, 3].map(i => (
                        <Skeleton key={i} className="h-20 w-full" />
                      ))}
                    </div>
                  ) : projects.length === 0 ? (
                    <div className="p-8 text-center text-muted-foreground">
                      <Code2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No projects yet</p>
                      <p className="text-sm">Create a project to start building</p>
                    </div>
                  ) : (
                    <div className="divide-y">
                      {projects.map(project => (
                        <div 
                          key={project.id}
                          className={`p-4 cursor-pointer hover-elevate ${selectedProject?.id === project.id ? 'bg-accent' : ''}`}
                          onClick={() => {
                            setSelectedProject(project);
                            setSelectedFile(null);
                          }}
                          data-testid={`project-card-${project.id}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                {getStatusIcon(project.status)}
                                <span className="font-medium truncate">{project.name}</span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1 truncate">
                                {getCompanyName(project.companyId)}
                              </p>
                            </div>
                            <Badge variant="outline" className="text-xs shrink-0">
                              {project.projectType?.replace('_', ' ') || 'app'}
                            </Badge>
                          </div>
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                              <span>Progress</span>
                              <span>{project.progress || 0}%</span>
                            </div>
                            <Progress value={project.progress || 0} className="h-1" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          {selectedProject && (
            <div className={isMobileView ? 'col-span-1' : 'col-span-8'}>
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-lg">{selectedProject.name}</CardTitle>
                      <CardDescription className="mt-1">
                        {selectedProject.description || "No description"}
                      </CardDescription>
                    </div>
                    {isProjectActive ? (
                      <Badge className="flex items-center gap-2 text-blue-500 border-blue-500">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Building...
                      </Badge>
                    ) : (
                      <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline" data-testid="button-generate-code">
                            <Plus className="mr-2 h-4 w-4" />
                            Add Feature
                          </Button>
                        </DialogTrigger>
                        <GenerateCodeDialog 
                          project={selectedProject}
                          onClose={() => setShowGenerateDialog(false)}
                        />
                      </Dialog>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    <Badge className={getStatusColor(selectedProject.status)}>
                      {selectedProject.status}
                    </Badge>
                    {(selectedProject.techStack as string[] || []).map((tech: string) => (
                      <Badge key={tech} variant="outline" className="text-xs">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <Tabs defaultValue="files" className="w-full">
                    <div className="border-b px-4">
                      <TabsList className="h-10 bg-transparent p-0 gap-4">
                        <TabsTrigger 
                          value="files" 
                          className="px-0 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
                          data-testid="tab-files"
                        >
                          <FileCode className="h-4 w-4 mr-2" />
                          Files
                        </TabsTrigger>
                        <TabsTrigger 
                          value="preview" 
                          className="px-0 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
                          data-testid="tab-preview"
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Preview
                        </TabsTrigger>
                        <TabsTrigger 
                          value="logs" 
                          className="px-0 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
                          data-testid="tab-logs"
                        >
                          <Terminal className="h-4 w-4 mr-2" />
                          Logs
                        </TabsTrigger>
                      </TabsList>
                    </div>
                    
                    <TabsContent value="files" className="m-0">
                      <div className={`grid ${selectedFile && !isMobileView ? 'grid-cols-3' : 'grid-cols-1'}`}>
                        <div className={selectedFile && !isMobileView ? 'border-r' : ''}>
                          <ScrollArea className="h-[300px]">
                            {filesLoading ? (
                              <div className="p-4 space-y-2">
                                {[1, 2, 3].map(i => <Skeleton key={i} className="h-8 w-full" />)}
                              </div>
                            ) : files.length === 0 ? (
                              <div className="p-8 text-center text-muted-foreground">
                                <FileCode className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                <p className="text-sm">No files yet</p>
                                <p className="text-xs">Generate code to create files</p>
                              </div>
                            ) : (
                              <div className="divide-y">
                                {files.map(file => (
                                  <div 
                                    key={file.id}
                                    className={`p-3 flex items-center gap-2 cursor-pointer hover-elevate ${selectedFile?.id === file.id ? 'bg-accent' : ''}`}
                                    onClick={() => setSelectedFile(file)}
                                    data-testid={`file-item-${file.id}`}
                                  >
                                    <FileCode className="h-4 w-4 text-muted-foreground shrink-0" />
                                    <span className="text-sm truncate flex-1">{file.path}</span>
                                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                                  </div>
                                ))}
                              </div>
                            )}
                          </ScrollArea>
                        </div>
                        
                        {selectedFile && !isMobileView && (
                          <div className="col-span-2">
                            <div className="flex items-center justify-between px-4 py-2 border-b bg-muted/30">
                              <span className="text-sm font-medium">{selectedFile.filename}</span>
                              <Badge variant="outline" className="text-xs">{selectedFile.language}</Badge>
                            </div>
                            <ScrollArea className="h-[268px]">
                              <pre className="p-4 text-xs font-mono bg-muted/20 overflow-x-auto">
                                <code>{selectedFile.content}</code>
                              </pre>
                            </ScrollArea>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="preview" className="m-0">
                      <ProjectPreview 
                        project={selectedProject} 
                        files={files} 
                      />
                    </TabsContent>
                    
                    <TabsContent value="logs" className="m-0">
                      <ScrollArea className="h-[300px]">
                        {logsLoading ? (
                          <div className="p-4 space-y-2">
                            {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
                          </div>
                        ) : logs.length === 0 ? (
                          <div className="p-8 text-center text-muted-foreground">
                            <Terminal className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">No logs yet</p>
                          </div>
                        ) : (
                          <div className="divide-y">
                            {logs.map(log => (
                              <div key={log.id} className="p-3" data-testid={`log-item-${log.id}`}>
                                <div className="flex items-center gap-2">
                                  {log.status === "success" ? (
                                    <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                                  ) : log.status === "error" ? (
                                    <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                                  ) : (
                                    <Terminal className="h-4 w-4 text-muted-foreground shrink-0" />
                                  )}
                                  <span className="text-sm font-medium">{log.title}</span>
                                  <Badge variant="outline" className="text-xs ml-auto">
                                    {log.logType}
                                  </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground mt-1 ml-6">
                                  {log.content}
                                </p>
                                <p className="text-xs text-muted-foreground/60 mt-1 ml-6">
                                  {log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </ScrollArea>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </ScrollArea>
  );
}

function NewProjectDialog({ companies, onClose }: { companies: Company[]; onClose: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [companyId, setCompanyId] = useState("");
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/dev-projects", {
        companyId,
        name,
        description,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dev-projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ 
        title: "Project received", 
        description: `Sam Replit is analyzing your request and will start building automatically` 
      });
      onClose();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>New Development Project</DialogTitle>
        <DialogDescription>
          Tell Sam Replit what you want to build. He will decide the best tech stack and architecture automatically.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-4">
        <div className="space-y-2">
          <Label htmlFor="company">Company</Label>
          <Select value={companyId} onValueChange={setCompanyId}>
            <SelectTrigger data-testid="select-company">
              <SelectValue placeholder="Select a company" />
            </SelectTrigger>
            <SelectContent>
              {companies.map(company => (
                <SelectItem key={company.id} value={company.id}>
                  {company.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">What do you want to build?</Label>
          <Input 
            id="name" 
            value={name} 
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Customer Dashboard, Task Manager, E-commerce Site"
            data-testid="input-project-name"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Tell me more (optional)</Label>
          <Textarea 
            id="description" 
            value={description} 
            onChange={e => setDescription(e.target.value)}
            placeholder="Describe the features you need, who will use it, or any specific requirements..."
            rows={4}
            data-testid="input-project-description"
          />
          <p className="text-xs text-muted-foreground">
            Sam will make all technical decisions. Just describe what you need.
          </p>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button 
          onClick={() => createMutation.mutate()}
          disabled={!name || !companyId || createMutation.isPending}
          data-testid="button-create-project"
        >
          {createMutation.isPending ? (
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Starting...</>
          ) : (
            "Start Building"
          )}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

function GenerateCodeDialog({ project, onClose }: { project: DevProject; onClose: () => void }) {
  const [prompt, setPrompt] = useState("");
  const { toast } = useToast();

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/dev-projects/${project.id}/generate`, {
        prompt,
        filePath: "src/feature.ts",
        language: "typescript",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dev-projects", project.id, "files"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dev-projects", project.id, "logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dev-projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Feature requested", description: "Sam Replit is working on it" });
      onClose();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Add Feature</DialogTitle>
        <DialogDescription>
          Tell Sam what feature or change you want. He'll decide how to implement it.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-4">
        <div className="space-y-2">
          <Label htmlFor="prompt">What do you need?</Label>
          <Textarea 
            id="prompt" 
            value={prompt} 
            onChange={e => setPrompt(e.target.value)}
            placeholder="Add a user login page, create an API endpoint for orders, add dark mode support..."
            rows={4}
            data-testid="input-code-prompt"
          />
          <p className="text-xs text-muted-foreground">
            Sam will create or update the necessary files automatically.
          </p>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button 
          onClick={() => generateMutation.mutate()}
          disabled={!prompt || generateMutation.isPending}
          data-testid="button-generate"
        >
          {generateMutation.isPending ? (
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Working...</>
          ) : (
            "Add Feature"
          )}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

function ProjectPreview({ project, files }: { project: DevProject; files: DevFile[] }) {
  const previewHtml = useMemo(() => {
    if (files.length === 0) {
      return null;
    }

    const appFile = files.find(f => f.path.includes('App.tsx') || f.path.includes('App.jsx') || f.path.includes('index.tsx'));
    
    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${project.name} - Preview</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
      padding: 20px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      color: #333;
    }
    .preview-container {
      max-width: 800px;
      margin: 0 auto;
      background: white;
      border-radius: 12px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      overflow: hidden;
    }
    .preview-header {
      background: #1a1a2e;
      color: white;
      padding: 16px 20px;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .preview-header h1 { font-size: 18px; font-weight: 600; }
    .dot { width: 12px; height: 12px; border-radius: 50%; }
    .dot-red { background: #ff5f56; }
    .dot-yellow { background: #ffbd2e; }
    .dot-green { background: #27c93f; }
    .preview-body { padding: 24px; }
    .component-card {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 16px;
      background: #fafafa;
    }
    .component-title {
      font-size: 14px;
      font-weight: 600;
      color: #374151;
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .component-title::before {
      content: '';
      width: 8px;
      height: 8px;
      background: #6366f1;
      border-radius: 2px;
    }
    .file-list { display: grid; gap: 8px; }
    .file-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      font-size: 13px;
    }
    .file-icon { color: #6366f1; }
    .file-path { flex: 1; font-family: monospace; color: #374151; }
    .file-lang { 
      font-size: 11px; 
      background: #e5e7eb; 
      padding: 2px 6px; 
      border-radius: 4px;
      text-transform: uppercase;
    }
    .tech-stack { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 16px; }
    .tech-badge {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 500;
    }
    .description { color: #6b7280; font-size: 14px; line-height: 1.6; margin-bottom: 16px; }
    .code-preview {
      background: #1e1e1e;
      border-radius: 8px;
      padding: 16px;
      margin-top: 16px;
      overflow: auto;
      max-height: 200px;
    }
    .code-preview pre {
      font-family: 'Fira Code', monospace;
      font-size: 12px;
      color: #d4d4d4;
      white-space: pre-wrap;
      word-break: break-all;
    }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 500;
    }
    .status-in_progress { background: #dbeafe; color: #1d4ed8; }
    .status-completed { background: #dcfce7; color: #16a34a; }
    .status-planning { background: #fef3c7; color: #d97706; }
  </style>
</head>
<body>
  <div class="preview-container">
    <div class="preview-header">
      <span class="dot dot-red"></span>
      <span class="dot dot-yellow"></span>
      <span class="dot dot-green"></span>
      <h1>${project.name}</h1>
    </div>
    <div class="preview-body">
      <p class="description">${project.description || 'AI-generated application'}</p>
      
      <div class="tech-stack">
        ${(project.techStack as string[] || ['react', 'typescript']).map(tech => 
          '<span class="tech-badge">' + tech + '</span>'
        ).join('')}
        <span class="status-badge status-${project.status}">${project.status}</span>
      </div>
      
      <div class="component-card" style="margin-top: 24px;">
        <div class="component-title">Project Files (${files.length})</div>
        <div class="file-list">
          ${files.map(f => 
            '<div class="file-item"><span class="file-icon">&#128196;</span><span class="file-path">' + f.path + '</span><span class="file-lang">' + f.language + '</span></div>'
          ).join('')}
        </div>
      </div>
      
      ${appFile ? 
        '<div class="component-card"><div class="component-title">Main Application Code</div><div class="code-preview"><pre>' + 
        appFile.content.slice(0, 800).replace(/</g, '&lt;').replace(/>/g, '&gt;') + 
        (appFile.content.length > 800 ? '\n\n// ... more code' : '') + 
        '</pre></div></div>' 
      : ''}
    </div>
  </div>
</body>
</html>
    `;
    
    return htmlContent;
  }, [project, files]);

  if (files.length === 0) {
    return (
      <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground">
        <Eye className="h-12 w-12 mb-3 opacity-50" />
        <p className="text-sm font-medium">No preview available</p>
        <p className="text-xs">Generate code files to see a preview</p>
      </div>
    );
  }

  return (
    <div className="h-[400px] relative">
      <div className="absolute top-2 right-2 z-10">
        <Button 
          size="sm" 
          variant="outline"
          onClick={() => {
            const blob = new Blob([previewHtml || ''], { type: 'text/html' });
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank');
          }}
          data-testid="button-open-preview"
        >
          <ExternalLink className="h-4 w-4 mr-2" />
          Open in New Tab
        </Button>
      </div>
      <iframe
        srcDoc={previewHtml || ''}
        className="w-full h-full border-0 rounded-b-lg"
        title={project.name + ' Preview'}
        sandbox="allow-scripts"
        data-testid="preview-iframe"
      />
    </div>
  );
}
