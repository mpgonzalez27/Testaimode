import { useState } from "react";
import { Plus, Code2, FolderCode, FileCode, Terminal, Play, CheckCircle2, AlertCircle, Clock, Loader2, ChevronRight } from "lucide-react";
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
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const { data: files = [], isLoading: filesLoading } = useQuery<DevFile[]>({
    queryKey: ["/api/dev-projects", selectedProject?.id, "files"],
    enabled: !!selectedProject,
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery<DevLog[]>({
    queryKey: ["/api/dev-projects", selectedProject?.id, "logs"],
    enabled: !!selectedProject,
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
                    <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
                      <DialogTrigger asChild>
                        <Button size="sm" data-testid="button-generate-code">
                          <Play className="mr-2 h-4 w-4" />
                          Generate Code
                        </Button>
                      </DialogTrigger>
                      <GenerateCodeDialog 
                        project={selectedProject}
                        onClose={() => setShowGenerateDialog(false)}
                      />
                    </Dialog>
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
  const [projectType, setProjectType] = useState("web_app");
  const [techStack, setTechStack] = useState("typescript,react");
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/dev-projects", {
        companyId,
        name,
        description,
        projectType,
        techStack: techStack.split(",").map(t => t.trim()).filter(Boolean),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dev-projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Project created", description: `${name} is ready for development` });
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
          Create a new software project for your AI developer to build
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
          <Label htmlFor="name">Project Name</Label>
          <Input 
            id="name" 
            value={name} 
            onChange={e => setName(e.target.value)}
            placeholder="My Awesome App"
            data-testid="input-project-name"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea 
            id="description" 
            value={description} 
            onChange={e => setDescription(e.target.value)}
            placeholder="Describe what this project should do..."
            data-testid="input-project-description"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="type">Project Type</Label>
            <Select value={projectType} onValueChange={setProjectType}>
              <SelectTrigger data-testid="select-project-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="web_app">Web App</SelectItem>
                <SelectItem value="api">API</SelectItem>
                <SelectItem value="mobile_app">Mobile App</SelectItem>
                <SelectItem value="library">Library</SelectItem>
                <SelectItem value="script">Script</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="stack">Tech Stack</Label>
            <Input 
              id="stack" 
              value={techStack} 
              onChange={e => setTechStack(e.target.value)}
              placeholder="typescript, react"
              data-testid="input-tech-stack"
            />
          </div>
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
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...</>
          ) : (
            "Create Project"
          )}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

function GenerateCodeDialog({ project, onClose }: { project: DevProject; onClose: () => void }) {
  const [prompt, setPrompt] = useState("");
  const [filePath, setFilePath] = useState("src/index.ts");
  const [language, setLanguage] = useState("typescript");
  const { toast } = useToast();

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/dev-projects/${project.id}/generate`, {
        prompt,
        filePath,
        language,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dev-projects", project.id, "files"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dev-projects", project.id, "logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dev-projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      toast({ title: "Code generated", description: `Created ${filePath}` });
      onClose();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Generate Code</DialogTitle>
        <DialogDescription>
          Describe what you want the Developer agent to build
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-4">
        <div className="space-y-2">
          <Label htmlFor="prompt">What should this file do?</Label>
          <Textarea 
            id="prompt" 
            value={prompt} 
            onChange={e => setPrompt(e.target.value)}
            placeholder="Create a React component that displays a user profile with avatar, name, and bio..."
            rows={4}
            data-testid="input-code-prompt"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="filePath">File Path</Label>
            <Input 
              id="filePath" 
              value={filePath} 
              onChange={e => setFilePath(e.target.value)}
              placeholder="src/components/Profile.tsx"
              data-testid="input-file-path"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="language">Language</Label>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger data-testid="select-language">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="typescript">TypeScript</SelectItem>
                <SelectItem value="javascript">JavaScript</SelectItem>
                <SelectItem value="python">Python</SelectItem>
                <SelectItem value="html">HTML</SelectItem>
                <SelectItem value="css">CSS</SelectItem>
                <SelectItem value="json">JSON</SelectItem>
              </SelectContent>
            </Select>
          </div>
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
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</>
          ) : (
            <><Play className="mr-2 h-4 w-4" /> Generate</>
          )}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
