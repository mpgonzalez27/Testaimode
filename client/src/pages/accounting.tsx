import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  Clock, 
  Plus, 
  Sparkles, 
  Check, 
  X, 
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
  Receipt
} from "lucide-react";
import type { FinancialTransaction, Company, Agent } from "@shared/schema";

const transactionTypes = [
  { value: "revenue", label: "Revenue", icon: TrendingUp, color: "text-green-600 dark:text-green-400" },
  { value: "expense", label: "Expense", icon: TrendingDown, color: "text-red-600 dark:text-red-400" },
  { value: "investment", label: "Investment", icon: ArrowUpRight, color: "text-blue-600 dark:text-blue-400" },
  { value: "loan", label: "Loan", icon: Building2, color: "text-orange-600 dark:text-orange-400" },
  { value: "transfer", label: "Transfer", icon: ArrowDownRight, color: "text-purple-600 dark:text-purple-400" },
];

const categories = [
  "sales", "payroll", "marketing", "operations", "legal", "technology", "other"
];

const statuses = ["pending", "approved", "completed", "rejected"];

export default function Accounting() {
  const { toast } = useToast();
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [manualDialogOpen, setManualDialogOpen] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [generatePrompt, setGeneratePrompt] = useState("");
  const [filterCompany, setFilterCompany] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");

  // Manual transaction form state
  const [manualForm, setManualForm] = useState({
    transactionType: "expense",
    category: "operations",
    amount: "",
    description: "",
    vendor: "",
    reference: ""
  });

  const { data: transactions = [], isLoading: transactionsLoading } = useQuery<FinancialTransaction[]>({
    queryKey: ["/api/financial-transactions"]
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"]
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ["/api/agents"]
  });

  // Get companies that have a CFO agent
  const companiesWithCFO = useMemo(() => {
    return companies.filter(company => 
      agents.some(agent => agent.companyId === company.id && agent.role === "CFO")
    );
  }, [companies, agents]);

  const generateMutation = useMutation({
    mutationFn: async (data: { companyId: string; prompt: string }) => {
      return apiRequest("POST", "/api/financial-transactions/generate", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/financial-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      setGenerateDialogOpen(false);
      setGeneratePrompt("");
      toast({ title: "Transaction generated", description: "CFO created a new financial record" });
    },
    onError: (error: Error) => {
      toast({ title: "Generation failed", description: error.message, variant: "destructive" });
    }
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof manualForm & { companyId: string }) => {
      return apiRequest("POST", "/api/financial-transactions", {
        ...data,
        amount: data.amount,
        status: "pending"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/financial-transactions"] });
      setManualDialogOpen(false);
      setManualForm({ transactionType: "expense", category: "operations", amount: "", description: "", vendor: "", reference: "" });
      toast({ title: "Transaction created", description: "Financial record added successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Creation failed", description: error.message, variant: "destructive" });
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest("PATCH", `/api/financial-transactions/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/financial-transactions"] });
      toast({ title: "Status updated" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/financial-transactions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/financial-transactions"] });
      toast({ title: "Transaction deleted" });
    }
  });

  // Calculate summary metrics
  const summary = useMemo(() => {
    const filtered = filterCompany === "all" 
      ? transactions 
      : transactions.filter(t => t.companyId === filterCompany);
    
    const safeParseFloat = (val: string) => {
      const parsed = parseFloat(val);
      return Number.isFinite(parsed) ? parsed : 0;
    };
    
    return {
      totalRevenue: filtered.filter(t => t.transactionType === "revenue").reduce((sum, t) => sum + safeParseFloat(t.amount), 0),
      totalExpenses: filtered.filter(t => t.transactionType === "expense").reduce((sum, t) => sum + safeParseFloat(t.amount), 0),
      pending: filtered.filter(t => t.status === "pending").length,
      total: filtered.length
    };
  }, [transactions, filterCompany]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      if (filterCompany !== "all" && t.companyId !== filterCompany) return false;
      if (filterType !== "all" && t.transactionType !== filterType) return false;
      return true;
    });
  }, [transactions, filterCompany, filterType]);

  const getCompanyName = (companyId: string | null) => {
    return companies.find(c => c.id === companyId)?.name || "Unknown";
  };

  const getTypeInfo = (type: string) => {
    return transactionTypes.find(t => t.value === type) || transactionTypes[0];
  };

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(parseFloat(amount));
  };

  const handleGenerate = () => {
    if (!selectedCompanyId || !generatePrompt.trim()) return;
    generateMutation.mutate({ companyId: selectedCompanyId, prompt: generatePrompt });
  };

  const handleManualCreate = () => {
    if (!selectedCompanyId || !manualForm.amount || !manualForm.description) return;
    createMutation.mutate({ ...manualForm, companyId: selectedCompanyId });
  };

  return (
    <ScrollArea className="flex-1 h-full">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Accounting</h1>
          <p className="text-muted-foreground">Financial records and CFO-generated transactions</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Dialog open={manualDialogOpen} onOpenChange={setManualDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-add-transaction">
                <Plus className="w-4 h-4 mr-2" />
                Add Transaction
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Add Transaction</DialogTitle>
                <DialogDescription>Create a new financial record manually</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
                  <SelectTrigger data-testid="select-company-manual">
                    <SelectValue placeholder="Select company" />
                  </SelectTrigger>
                  <SelectContent>
                    {companies.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={manualForm.transactionType} onValueChange={v => setManualForm(f => ({ ...f, transactionType: v }))}>
                  <SelectTrigger data-testid="select-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {transactionTypes.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={manualForm.category} onValueChange={v => setManualForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger data-testid="select-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(c => (
                      <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  placeholder="Amount"
                  value={manualForm.amount}
                  onChange={e => setManualForm(f => ({ ...f, amount: e.target.value }))}
                  data-testid="input-amount"
                />
                <Input
                  placeholder="Description"
                  value={manualForm.description}
                  onChange={e => setManualForm(f => ({ ...f, description: e.target.value }))}
                  data-testid="input-description"
                />
                <Input
                  placeholder="Vendor (optional)"
                  value={manualForm.vendor}
                  onChange={e => setManualForm(f => ({ ...f, vendor: e.target.value }))}
                  data-testid="input-vendor"
                />
                <Input
                  placeholder="Reference # (optional)"
                  value={manualForm.reference}
                  onChange={e => setManualForm(f => ({ ...f, reference: e.target.value }))}
                  data-testid="input-reference"
                />
                <Button 
                  className="w-full" 
                  onClick={handleManualCreate}
                  disabled={!selectedCompanyId || !manualForm.amount || !manualForm.description || createMutation.isPending}
                  data-testid="button-create-transaction"
                >
                  {createMutation.isPending ? "Creating..." : "Create Transaction"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={generateDialogOpen} onOpenChange={setGenerateDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={companiesWithCFO.length === 0} data-testid="button-generate-transaction">
                <Sparkles className="w-4 h-4 mr-2" />
                AI Generate
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Generate Financial Record</DialogTitle>
                <DialogDescription>CFO will create a transaction based on your description</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
                  <SelectTrigger data-testid="select-company-generate">
                    <SelectValue placeholder="Select company with CFO" />
                  </SelectTrigger>
                  <SelectContent>
                    {companiesWithCFO.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  placeholder="Describe the transaction (e.g., 'Record monthly cloud hosting expense of around $500')"
                  value={generatePrompt}
                  onChange={e => setGeneratePrompt(e.target.value)}
                  rows={4}
                  data-testid="input-generate-prompt"
                />
                <Button 
                  className="w-full" 
                  onClick={handleGenerate}
                  disabled={!selectedCompanyId || !generatePrompt.trim() || generateMutation.isPending}
                  data-testid="button-submit-generate"
                >
                  {generateMutation.isPending ? "Generating..." : "Generate Record"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card data-testid="card-metric-revenue">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <TrendingUp className="w-4 h-4 text-green-600 dark:text-green-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {formatCurrency(summary.totalRevenue.toString())}
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-metric-expenses">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
            <TrendingDown className="w-4 h-4 text-red-600 dark:text-red-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600 dark:text-red-400">
              {formatCurrency(summary.totalExpenses.toString())}
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-metric-net">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium">Net Income</CardTitle>
            <DollarSign className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${summary.totalRevenue - summary.totalExpenses >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
              {formatCurrency((summary.totalRevenue - summary.totalExpenses).toString())}
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-metric-pending">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Clock className="w-4 h-4 text-orange-600 dark:text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.pending}</div>
            <p className="text-xs text-muted-foreground">of {summary.total} transactions</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <Select value={filterCompany} onValueChange={setFilterCompany}>
          <SelectTrigger className="w-48" data-testid="filter-company">
            <SelectValue placeholder="Filter by company" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Companies</SelectItem>
            {companies.map(c => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-48" data-testid="filter-type">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {transactionTypes.map(t => (
              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Transactions List */}
      {transactionsLoading ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            Loading transactions...
          </CardContent>
        </Card>
      ) : filteredTransactions.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <Receipt className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No transactions found</p>
            <p className="text-sm mt-2">Add transactions manually or let the CFO generate them</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredTransactions.map(transaction => {
            const typeInfo = getTypeInfo(transaction.transactionType);
            const TypeIcon = typeInfo.icon;
            
            return (
              <Card key={transaction.id} data-testid={`card-transaction-${transaction.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-md bg-muted ${typeInfo.color}`}>
                        <TypeIcon className="w-4 h-4" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium">{transaction.description}</span>
                          <Badge variant="outline" className="text-xs">
                            {transaction.category}
                          </Badge>
                          <Badge 
                            variant={
                              transaction.status === "completed" ? "default" :
                              transaction.status === "approved" ? "secondary" :
                              transaction.status === "rejected" ? "destructive" : "outline"
                            }
                            className="text-xs"
                          >
                            {transaction.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
                          <span>{getCompanyName(transaction.companyId)}</span>
                          {transaction.vendor && <span>Vendor: {transaction.vendor}</span>}
                          {transaction.reference && <span>Ref: {transaction.reference}</span>}
                          <span>{new Date(transaction.transactionDate).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-lg font-semibold ${transaction.transactionType === "expense" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                        {transaction.transactionType === "expense" ? "-" : "+"}{formatCurrency(transaction.amount)}
                      </span>
                      {transaction.status === "pending" && (
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => updateStatusMutation.mutate({ id: transaction.id, status: "approved" })}
                            data-testid={`button-approve-${transaction.id}`}
                          >
                            <Check className="w-4 h-4 text-green-600" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => updateStatusMutation.mutate({ id: transaction.id, status: "rejected" })}
                            data-testid={`button-reject-${transaction.id}`}
                          >
                            <X className="w-4 h-4 text-red-600" />
                          </Button>
                        </div>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(transaction.id)}
                        data-testid={`button-delete-${transaction.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      </div>
    </ScrollArea>
  );
}
