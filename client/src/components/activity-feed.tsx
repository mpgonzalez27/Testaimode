import { MessageSquare, Zap, CheckCircle, AlertCircle, Bot, Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import type { Activity, Agent, Company } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

interface ActivityFeedProps {
  activities: Activity[];
  agents?: Agent[];
  companies?: Company[];
  isLoading?: boolean;
  maxHeight?: string;
}

const activityIcons: Record<string, React.ReactNode> = {
  command: <Zap className="h-4 w-4" />,
  decision: <CheckCircle className="h-4 w-4" />,
  communication: <MessageSquare className="h-4 w-4" />,
  task: <CheckCircle className="h-4 w-4" />,
  system: <AlertCircle className="h-4 w-4" />,
};

const activityColors: Record<string, string> = {
  command: "bg-primary text-primary-foreground",
  decision: "bg-chart-2 text-white",
  communication: "bg-chart-1 text-white",
  task: "bg-chart-4 text-white",
  system: "bg-muted text-muted-foreground",
};

export function ActivityFeed({ 
  activities, 
  agents = [], 
  companies = [], 
  isLoading,
  maxHeight = "400px" 
}: ActivityFeedProps) {
  const getAgent = (agentId: string | null) => agents.find(a => a.id === agentId);
  const getCompany = (companyId: string | null) => companies.find(c => c.id === companyId);

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (activities.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-3">
              <Bot className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">No activity yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Use the command interface to get started
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea style={{ height: maxHeight }}>
          <div className="space-y-1 p-4 pt-0">
            {activities.map((activity) => {
              const agent = getAgent(activity.agentId);
              const company = getCompany(activity.companyId);

              return (
                <div
                  key={activity.id}
                  className="flex gap-3 p-3 rounded-lg hover-elevate transition-colors"
                  data-testid={`activity-item-${activity.id}`}
                >
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarFallback className={activityColors[activity.activityType] || "bg-muted"}>
                      {activityIcons[activity.activityType] || <Zap className="h-4 w-4" />}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1 space-y-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium leading-tight">
                        {activity.title}
                      </p>
                      <span className="text-[10px] text-muted-foreground whitespace-nowrap shrink-0">
                        {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    
                    {activity.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {activity.description}
                      </p>
                    )}
                    
                    <div className="flex items-center gap-2 flex-wrap">
                      {agent && (
                        <Badge variant="outline" className="text-[10px] gap-1">
                          <Bot className="h-2.5 w-2.5" />
                          {agent.name}
                        </Badge>
                      )}
                      {company && (
                        <Badge variant="outline" className="text-[10px] gap-1">
                          <Building2 className="h-2.5 w-2.5" />
                          {company.name}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
