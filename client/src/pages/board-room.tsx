import { useState, useRef, useEffect } from "react";
import { Send, Trash2, Users, MessageSquare } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { useMobileView } from "@/lib/mobile-view";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Company, Agent, BoardRoomMessage } from "@shared/schema";

const roleColors: Record<string, string> = {
  CEO: "bg-blue-500",
  CFO: "bg-green-500",
  CTO: "bg-purple-500",
  CMO: "bg-orange-500",
  COO: "bg-cyan-500",
  HR: "bg-pink-500",
  LEGAL: "bg-yellow-600",
};

const roleInitials: Record<string, string> = {
  CEO: "CE",
  CFO: "CF",
  CTO: "CT",
  CMO: "CM",
  COO: "CO",
  HR: "HR",
  LEGAL: "LG",
};

export default function BoardRoom() {
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [message, setMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { isMobileView } = useMobileView();

  const { data: companies = [], isLoading: companiesLoading } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"],
  });

  const { data: messages = [], isLoading: messagesLoading, refetch: refetchMessages } = useQuery<BoardRoomMessage[]>({
    queryKey: ["/api/board-room", selectedCompanyId, "messages"],
    enabled: !!selectedCompanyId,
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      return await apiRequest("POST", `/api/board-room/${selectedCompanyId}/messages`, { content });
    },
    onSuccess: () => {
      refetchMessages();
      queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    },
  });

  const clearMessagesMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("DELETE", `/api/board-room/${selectedCompanyId}/messages`);
    },
    onSuccess: () => {
      refetchMessages();
      toast({
        title: "Cleared",
        description: "Board room conversation cleared",
      });
    },
  });

  useEffect(() => {
    if (companies.length > 0 && !selectedCompanyId) {
      setSelectedCompanyId(companies[0].id);
    }
  }, [companies, selectedCompanyId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!message.trim() || !selectedCompanyId || sendMessageMutation.isPending) return;
    
    const content = message;
    setMessage("");
    await sendMessageMutation.mutateAsync(content);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const selectedCompany = companies.find(c => c.id === selectedCompanyId);
  const companyAgents = agents.filter(a => a.companyId === selectedCompanyId && a.role !== "DEVELOPER");

  const getAgentForMessage = (agentId: string | null) => {
    if (!agentId) return null;
    return agents.find(a => a.id === agentId);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className={`flex items-center justify-between gap-4 flex-wrap border-b ${isMobileView ? 'p-3' : 'p-4'}`}>
        <div className="flex items-center gap-3">
          <Users className="h-5 w-5 text-muted-foreground" />
          <h1 className={`font-semibold tracking-tight ${isMobileView ? 'text-lg' : 'text-xl'}`} data-testid="text-page-title">
            Board Room
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
            <SelectTrigger className="w-48" data-testid="select-company">
              <SelectValue placeholder="Select company" />
            </SelectTrigger>
            <SelectContent>
              {companies.map((company) => (
                <SelectItem key={company.id} value={company.id}>
                  {company.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedCompanyId && messages.length > 0 && (
            <Button 
              variant="outline" 
              size="icon" 
              onClick={() => clearMessagesMutation.mutate()}
              disabled={clearMessagesMutation.isPending}
              data-testid="button-clear-messages"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {!selectedCompanyId || companiesLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center text-muted-foreground">
            {companiesLoading ? (
              <Skeleton className="h-8 w-48" />
            ) : (
              <>
                <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Select a company to start a board meeting</p>
              </>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className={`border-b ${isMobileView ? 'px-3 py-2' : 'px-4 py-3'}`}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-muted-foreground">Attendees:</span>
              <Badge variant="secondary">You (Board Chair)</Badge>
              {companyAgents.map((agent) => (
                <Badge 
                  key={agent.id} 
                  variant="outline"
                  className="flex items-center gap-1"
                >
                  <div className={`h-2 w-2 rounded-full ${roleColors[agent.role] || 'bg-gray-500'}`} />
                  {agent.role}
                  {agent.status === "processing" && (
                    <div className="h-1.5 w-1.5 rounded-full bg-yellow-500 animate-pulse ml-1" />
                  )}
                </Badge>
              ))}
            </div>
          </div>

          <ScrollArea className="flex-1">
            <div className={`space-y-4 ${isMobileView ? 'p-3' : 'p-4'}`}>
              {messagesLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-3">
                      <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-16 w-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="mb-2">No messages yet</p>
                  <p className="text-sm">Start the board meeting by sending a message</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const agent = getAgentForMessage(msg.agentId);
                  const isUser = msg.senderType === "user";
                  
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
                      data-testid={`message-${msg.id}`}
                    >
                      <Avatar className="h-10 w-10 shrink-0">
                        <AvatarFallback className={isUser ? "bg-primary text-primary-foreground" : roleColors[agent?.role || ""] || "bg-gray-500"}>
                          {isUser ? "BC" : roleInitials[agent?.role || ""] || "AG"}
                        </AvatarFallback>
                      </Avatar>
                      <div className={`flex-1 max-w-[80%] ${isUser ? 'text-right' : ''}`}>
                        <div className={`flex items-center gap-2 mb-1 ${isUser ? 'justify-end' : ''}`}>
                          <span className="font-medium text-sm">
                            {isUser ? "You (Board Chair)" : `${agent?.name || "Agent"} (${agent?.role || ""})`}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <Card className={isUser ? "bg-primary/10 border-primary/20" : ""}>
                          <CardContent className="p-3">
                            <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          <div className={`border-t ${isMobileView ? 'p-3' : 'p-4'}`}>
            <div className="flex gap-2">
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Address your executive team..."
                className="min-h-[60px] resize-none"
                disabled={sendMessageMutation.isPending}
                data-testid="input-message"
              />
              <Button
                onClick={handleSendMessage}
                disabled={!message.trim() || sendMessageMutation.isPending}
                size="icon"
                className="h-auto aspect-square"
                data-testid="button-send-message"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            {sendMessageMutation.isPending && (
              <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
                <div className="h-2 w-2 rounded-full bg-yellow-500 animate-pulse" />
                <span>Executives are responding...</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
