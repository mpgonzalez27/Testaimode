import { Link } from "wouter";
import { Building2, Users, Clock, MoreVertical, Play, Pause, Archive } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Company, Agent } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

interface CompanyCardProps {
  company: Company;
  agents?: Agent[];
  onStatusChange?: (companyId: string, status: string) => void;
}

const statusColors: Record<string, string> = {
  active: "bg-status-online",
  paused: "bg-status-away",
  archived: "bg-status-offline",
};

const roleColors: Record<string, string> = {
  CEO: "bg-chart-1",
  CFO: "bg-chart-2",
  LEGAL: "bg-chart-3",
  HR: "bg-chart-4",
  CTO: "bg-chart-5",
  CMO: "bg-primary",
  COO: "bg-secondary-foreground",
};

export function CompanyCard({ company, agents = [], onStatusChange }: CompanyCardProps) {
  const activeAgents = agents.filter(a => a.status === "active" || a.status === "processing");

  return (
    <Card className="hover-elevate transition-all duration-200" data-testid={`card-company-${company.id}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
            <Building2 className="h-5 w-5 text-muted-foreground" />
          </div>
          <div>
            <Link href={`/companies/${company.id}`}>
              <h3 className="font-semibold leading-none tracking-tight hover:text-primary cursor-pointer" data-testid={`text-company-name-${company.id}`}>
                {company.name}
              </h3>
            </Link>
            {company.industry && (
              <p className="text-xs text-muted-foreground mt-1">{company.industry}</p>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <div className={`h-2 w-2 rounded-full ${statusColors[company.status]}`} />
            <span className="text-xs text-muted-foreground capitalize">{company.status}</span>
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`button-company-menu-${company.id}`}>
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {company.status !== "active" && (
                <DropdownMenuItem onClick={() => onStatusChange?.(company.id, "active")}>
                  <Play className="mr-2 h-4 w-4" />
                  Activate
                </DropdownMenuItem>
              )}
              {company.status === "active" && (
                <DropdownMenuItem onClick={() => onStatusChange?.(company.id, "paused")}>
                  <Pause className="mr-2 h-4 w-4" />
                  Pause
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => onStatusChange?.(company.id, "archived")}>
                <Archive className="mr-2 h-4 w-4" />
                Archive
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {company.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {company.description}
          </p>
        )}
        
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{agents.length} agents</span>
          </div>
          
          <div className="flex -space-x-2">
            {agents.slice(0, 4).map((agent) => (
              <Avatar key={agent.id} className="h-7 w-7 border-2 border-background">
                <AvatarFallback className={`text-[10px] text-white ${roleColors[agent.role] || "bg-muted"}`}>
                  {agent.role.slice(0, 2)}
                </AvatarFallback>
              </Avatar>
            ))}
            {agents.length > 4 && (
              <Avatar className="h-7 w-7 border-2 border-background">
                <AvatarFallback className="text-[10px] bg-muted">
                  +{agents.length - 4}
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          <span>Created {formatDistanceToNow(new Date(company.createdAt), { addSuffix: true })}</span>
          {activeAgents.length > 0 && (
            <Badge variant="secondary" className="ml-auto text-[10px]">
              {activeAgents.length} active
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
