import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Check, Clock, AlertCircle, ListTodo, ChevronDown, ChevronUp, Send, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Task, Agent, Company } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

interface TaskCenterProps {
  agents: Agent[];
  companies: Company[];
}

export function TaskCenter({ agents, companies }: TaskCenterProps) {
  const [expandedTask, setExpandedTask] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const { data: outstandingTasks = [], isLoading: outstandingLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks", "outstanding"],
    queryFn: () => fetch("/api/tasks?filter=outstanding").then(r => r.json()),
  });

  const { data: blockedTasks = [], isLoading: blockedLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks", "blocked"],
    queryFn: () => fetch("/api/tasks?filter=blocked").then(r => r.json()),
  });

  const { data: completedTasks = [], isLoading: completedLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks", "completed"],
    queryFn: () => fetch("/api/tasks?filter=completed&limit=20").then(r => r.json()),
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      return apiRequest("PATCH", `/api/tasks/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });

  const answerTaskMutation = useMutation({
    mutationFn: async ({ id, answer }: { id: string; answer: string }) => {
      return apiRequest("POST", `/api/tasks/${id}/answer`, { answer });
    },
    onSuccess: (_, { id }) => {
      setAnswers(prev => {
        const newAnswers = { ...prev };
        delete newAnswers[id];
        return newAnswers;
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });

  const getAgentName = (agentId: string | null) => {
    if (!agentId) return "Unassigned";
    const agent = agents.find(a => a.id === agentId);
    return agent?.name || "Unknown Agent";
  };

  const getCompanyName = (companyId: string | null) => {
    if (!companyId) return "No Company";
    const company = companies.find(c => c.id === companyId);
    return company?.name || "Unknown Company";
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "critical": return "destructive";
      case "high": return "destructive";
      case "medium": return "secondary";
      case "low": return "outline";
      default: return "secondary";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed": return <Check className="h-4 w-4 text-green-500" />;
      case "in_progress": return <Clock className="h-4 w-4 text-blue-500" />;
      case "blocked_user": return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      default: return <ListTodo className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const handleResolveBlocked = (taskId: string) => {
    updateTaskMutation.mutate({
      id: taskId,
      data: { status: "in_progress", blockedReason: null }
    });
  };

  const handleCompleteTask = (taskId: string) => {
    updateTaskMutation.mutate({
      id: taskId,
      data: { status: "completed" }
    });
  };

  const handleAnswerSubmit = (taskId: string) => {
    const answer = answers[taskId]?.trim();
    if (!answer) return;
    answerTaskMutation.mutate({ id: taskId, answer });
  };

  const isKickoffQuestion = (task: Task) => {
    const metadata = task.metadata as Record<string, unknown> | null;
    return metadata?.kickoff === true;
  };

  const renderTaskCard = (task: Task, showActions: boolean = false) => {
    const isExpanded = expandedTask === task.id;
    
    return (
      <div
        key={task.id}
        className="p-3 border rounded-md bg-card hover-elevate cursor-pointer"
        onClick={() => setExpandedTask(isExpanded ? null : task.id)}
        data-testid={`task-item-${task.id}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            {getStatusIcon(task.status)}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate" data-testid={`task-title-${task.id}`}>
                {task.title}
              </p>
              <div className="flex items-center gap-2 flex-wrap mt-1">
                <span className="text-xs text-muted-foreground">
                  {getAgentName(task.agentId)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {getCompanyName(task.companyId)}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Badge variant={getPriorityColor(task.priority)} className="text-xs">
              {task.priority}
            </Badge>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="mt-3 pt-3 border-t space-y-3" onClick={e => e.stopPropagation()}>
            {task.description && (
              <p className="text-sm text-muted-foreground">{task.description}</p>
            )}
            {task.blockedReason && (
              <div className="p-2 bg-yellow-500/10 rounded-md border border-yellow-500/20">
                <p className="text-sm font-medium text-yellow-600 dark:text-yellow-400">
                  {isKickoffQuestion(task) ? "The agent is asking:" : "Waiting for you:"}
                </p>
                <p className="text-sm text-muted-foreground">{task.blockedReason}</p>
              </div>
            )}
            
            {showActions && task.status === "blocked_user" && isKickoffQuestion(task) && (
              <div className="space-y-2">
                <Textarea
                  placeholder="Type your answer here..."
                  value={answers[task.id] || ""}
                  onChange={(e) => setAnswers(prev => ({ ...prev, [task.id]: e.target.value }))}
                  className="min-h-[80px] text-sm"
                  data-testid={`input-answer-${task.id}`}
                />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    onClick={() => handleAnswerSubmit(task.id)}
                    disabled={answerTaskMutation.isPending || !answers[task.id]?.trim()}
                    data-testid={`button-submit-answer-${task.id}`}
                  >
                    {answerTaskMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-1" />
                    ) : (
                      <Send className="h-4 w-4 mr-1" />
                    )}
                    Submit Answer
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">
                Created {formatDistanceToNow(new Date(task.createdAt), { addSuffix: true })}
              </span>
              {showActions && (
                <div className="flex gap-2">
                  {task.status === "blocked_user" && !isKickoffQuestion(task) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResolveBlocked(task.id)}
                      disabled={updateTaskMutation.isPending}
                      data-testid={`button-resolve-${task.id}`}
                    >
                      I've done this
                    </Button>
                  )}
                  {(task.status === "pending" || task.status === "in_progress") && (
                    <Button
                      size="sm"
                      onClick={() => handleCompleteTask(task.id)}
                      disabled={updateTaskMutation.isPending}
                      data-testid={`button-complete-${task.id}`}
                    >
                      Mark Complete
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderEmptyState = (message: string) => (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <ListTodo className="h-8 w-8 text-muted-foreground mb-2" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );

  return (
    <Card data-testid="task-center">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <ListTodo className="h-5 w-5" />
          Task Center
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="outstanding" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="outstanding" className="text-xs" data-testid="tab-outstanding">
              Outstanding
              {outstandingTasks.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs">
                  {outstandingTasks.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="blocked" className="text-xs" data-testid="tab-blocked">
              Waiting on You
              {blockedTasks.length > 0 && (
                <Badge variant="destructive" className="ml-1 text-xs">
                  {blockedTasks.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs" data-testid="tab-history">
              History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="outstanding" className="mt-3">
            <ScrollArea className="h-[300px] pr-2">
              <div className="space-y-2">
                {outstandingLoading ? (
                  <>
                    <Skeleton className="h-16" />
                    <Skeleton className="h-16" />
                  </>
                ) : outstandingTasks.length === 0 ? (
                  renderEmptyState("No outstanding tasks")
                ) : (
                  outstandingTasks.map(task => renderTaskCard(task, true))
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="blocked" className="mt-3">
            <ScrollArea className="h-[300px] pr-2">
              <div className="space-y-2">
                {blockedLoading ? (
                  <Skeleton className="h-16" />
                ) : blockedTasks.length === 0 ? (
                  renderEmptyState("No tasks waiting for you")
                ) : (
                  blockedTasks.map(task => renderTaskCard(task, true))
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="history" className="mt-3">
            <ScrollArea className="h-[300px] pr-2">
              <div className="space-y-2">
                {completedLoading ? (
                  <>
                    <Skeleton className="h-16" />
                    <Skeleton className="h-16" />
                  </>
                ) : completedTasks.length === 0 ? (
                  renderEmptyState("No completed tasks yet")
                ) : (
                  completedTasks.map(task => renderTaskCard(task, false))
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
