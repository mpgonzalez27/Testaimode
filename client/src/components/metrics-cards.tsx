import { Building2, Bot, CheckCircle2, Activity } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface MetricCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  isLoading?: boolean;
}

function MetricCard({ title, value, icon, trend, isLoading }: MetricCardProps) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </div>
            <Skeleton className="h-10 w-10 rounded-lg" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{title}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold tracking-tight">{value}</p>
              {trend && (
                <span
                  className={`text-xs font-medium ${
                    trend.isPositive ? "text-status-online" : "text-status-busy"
                  }`}
                >
                  {trend.isPositive ? "+" : ""}{trend.value}%
                </span>
              )}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface MetricsCardsProps {
  companiesCount: number;
  agentsCount: number;
  tasksCompleted: number;
  activeAgents: number;
  isLoading?: boolean;
}

export function MetricsCards({
  companiesCount,
  agentsCount,
  tasksCompleted,
  activeAgents,
  isLoading,
}: MetricsCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard
        title="Active Companies"
        value={companiesCount}
        icon={<Building2 className="h-5 w-5 text-muted-foreground" />}
        isLoading={isLoading}
      />
      <MetricCard
        title="Total Agents"
        value={agentsCount}
        icon={<Bot className="h-5 w-5 text-muted-foreground" />}
        isLoading={isLoading}
      />
      <MetricCard
        title="Tasks Completed"
        value={tasksCompleted}
        icon={<CheckCircle2 className="h-5 w-5 text-muted-foreground" />}
        trend={{ value: 12, isPositive: true }}
        isLoading={isLoading}
      />
      <MetricCard
        title="Active Agents"
        value={activeAgents}
        icon={<Activity className="h-5 w-5 text-muted-foreground" />}
        isLoading={isLoading}
      />
    </div>
  );
}
