import { useState } from "react";
import { Loader2, Building2, Bot, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface CompanyCreationModalProps {
  open: boolean;
  onClose: () => void;
}

const defaultRoles = [
  { id: "CEO", name: "CEO", description: "Chief Executive Officer - Overall strategy and vision" },
  { id: "CFO", name: "CFO", description: "Chief Financial Officer - Financial planning and analysis" },
  { id: "CTO", name: "CTO", description: "Chief Technology Officer - Technical architecture and development" },
  { id: "CMO", name: "CMO", description: "Chief Marketing Officer - Marketing and growth strategy" },
  { id: "LEGAL", name: "Legal", description: "Legal Counsel - Compliance and legal matters" },
  { id: "HR", name: "HR", description: "Human Resources - People and culture" },
];

export function CompanyCreationModal({ open, onClose }: CompanyCreationModalProps) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [industry, setIndustry] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>(["CEO", "CFO", "CTO"]);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createCompany = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/companies", {
        name,
        description,
        industry,
        roles: selectedRoles,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Company Created",
        description: `${name} has been created with ${selectedRoles.length} agents.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      handleClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create company.",
        variant: "destructive",
      });
    },
  });

  const handleClose = () => {
    setStep(1);
    setName("");
    setDescription("");
    setIndustry("");
    setSelectedRoles(["CEO", "CFO", "CTO"]);
    onClose();
  };

  const toggleRole = (roleId: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleId)
        ? prev.filter((r) => r !== roleId)
        : [...prev, roleId]
    );
  };

  const canProceed = step === 1 ? name.trim().length > 0 : selectedRoles.length > 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Create New Company
          </DialogTitle>
          <DialogDescription>
            {step === 1
              ? "Enter the basic details for your new company."
              : "Select which AI agents to assign to this company."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-2 py-2">
          <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${step === 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            {step > 1 ? <Check className="h-4 w-4" /> : "1"}
          </div>
          <div className="h-px w-8 bg-border" />
          <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${step === 2 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            2
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Company Name</Label>
              <Input
                id="name"
                placeholder="e.g., TechStartup Inc."
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="input-company-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="industry">Industry</Label>
              <Input
                id="industry"
                placeholder="e.g., SaaS, E-commerce, FinTech"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                data-testid="input-company-industry"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Describe what this company does..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[80px]"
                data-testid="input-company-description"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3 py-4">
            {defaultRoles.map((role) => (
              <div
                key={role.id}
                className="flex items-start gap-3 p-3 rounded-lg border hover-elevate cursor-pointer"
                onClick={() => toggleRole(role.id)}
                data-testid={`checkbox-role-${role.id.toLowerCase()}`}
              >
                <Checkbox
                  checked={selectedRoles.includes(role.id)}
                  onCheckedChange={() => toggleRole(role.id)}
                  className="mt-0.5"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm">{role.name}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {role.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {step === 2 && (
            <Button variant="outline" onClick={() => setStep(1)}>
              Back
            </Button>
          )}
          {step === 1 ? (
            <Button onClick={() => setStep(2)} disabled={!canProceed} data-testid="button-next-step">
              Next
            </Button>
          ) : (
            <Button
              onClick={() => createCompany.mutate()}
              disabled={!canProceed || createCompany.isPending}
              data-testid="button-create-company"
            >
              {createCompany.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Company"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
