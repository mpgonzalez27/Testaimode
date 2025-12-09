import { Settings as SettingsIcon, Moon, Sun, Bell, Globe, Database, Zap } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useTheme } from "@/lib/theme";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">
            Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure your AI Entrepreneur Hub
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              {theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              Appearance
            </CardTitle>
            <CardDescription>
              Customize how the dashboard looks
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Dark Mode</Label>
                <p className="text-xs text-muted-foreground">
                  Switch between light and dark themes
                </p>
              </div>
              <Switch
                checked={theme === "dark"}
                onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
                data-testid="switch-dark-mode"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bell className="h-4 w-4" />
              Notifications
            </CardTitle>
            <CardDescription>
              Configure how you receive updates from agents
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Agent Activity Alerts</Label>
                <p className="text-xs text-muted-foreground">
                  Get notified when agents complete tasks
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-agent-alerts" />
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Improvement Suggestions</Label>
                <p className="text-xs text-muted-foreground">
                  Get notified when agents suggest improvements
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-improvement-alerts" />
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Critical Alerts Only</Label>
                <p className="text-xs text-muted-foreground">
                  Only receive notifications for critical events
                </p>
              </div>
              <Switch data-testid="switch-critical-only" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Zap className="h-4 w-4" />
              AI Configuration
            </CardTitle>
            <CardDescription>
              Configure AI agent behavior
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Autonomous Mode</Label>
                <p className="text-xs text-muted-foreground">
                  Allow agents to make decisions without approval
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-autonomous-mode" />
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Agent-to-Agent Communication</Label>
                <p className="text-xs text-muted-foreground">
                  Allow agents to communicate and collaborate directly
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-agent-communication" />
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Self-Improvement</Label>
                <p className="text-xs text-muted-foreground">
                  Allow agents to suggest system improvements
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-self-improvement" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4" />
              Data & Storage
            </CardTitle>
            <CardDescription>
              Manage your data and storage settings
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label>Persistent Memory</Label>
                <p className="text-xs text-muted-foreground">
                  Store agent memories and learnings permanently
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-persistent-memory" />
            </div>
            <Separator />
            <div className="p-4 bg-muted/50 rounded-lg">
              <p className="text-sm font-medium">Storage Status</p>
              <div className="flex items-center gap-4 mt-2">
                <div className="flex-1">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Database</span>
                    <span className="text-status-online">Connected</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Object Storage</span>
                    <span className="text-status-online">Connected</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  );
}
