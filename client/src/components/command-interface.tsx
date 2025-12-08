import { useState } from "react";
import { Send, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export function CommandInterface() {
  const [command, setCommand] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const executeCommand = useMutation({
    mutationFn: async (commandText: string) => {
      const response = await apiRequest("POST", "/api/commands", { command: commandText });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Command Executed",
        description: data.message || "Your command has been processed.",
      });
      setCommand("");
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/commands"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Command Failed",
        description: error.message || "Failed to execute command.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (command.trim()) {
      executeCommand.mutate(command.trim());
    }
  };

  const exampleCommands = [
    "Build me a SaaS analytics company",
    "Create an e-commerce startup focused on sustainable products",
    "Start a fintech company for small business loans",
  ];

  return (
    <Card className="border-2 border-dashed border-primary/20">
      <CardContent className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Command Center</h2>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <Textarea
            placeholder="Create a new company or give instructions to your board... 

Example: 'Build me a SaaS company that helps restaurants manage their inventory'"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            className="min-h-[120px] resize-none text-base"
            data-testid="input-command"
          />
          
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex flex-wrap gap-2">
              {exampleCommands.map((example, index) => (
                <Button
                  key={index}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCommand(example)}
                  className="text-xs"
                  data-testid={`button-example-command-${index}`}
                >
                  {example.slice(0, 30)}...
                </Button>
              ))}
            </div>
            
            <Button
              type="submit"
              disabled={!command.trim() || executeCommand.isPending}
              data-testid="button-execute-command"
            >
              {executeCommand.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Execute Command
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
