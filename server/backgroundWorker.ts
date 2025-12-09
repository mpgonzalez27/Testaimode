import { storage } from "./storage";
import { processMessageQueue } from "./aiAgents";

let isRunning = false;
let workerId: NodeJS.Timeout | null = null;

export type BroadcastFn = (type: string, data: unknown) => void;
let broadcastFn: BroadcastFn | null = null;

export function setBroadcast(fn: BroadcastFn) {
  broadcastFn = fn;
}

function broadcast(type: string, data: unknown) {
  if (broadcastFn) {
    broadcastFn(type, data);
  }
}

async function runAgentTasks(): Promise<void> {
  if (isRunning) return;
  isRunning = true;

  try {
    const companies = await storage.getCompanies();
    
    for (const company of companies) {
      if (company.status !== "active") continue;

      const agents = await storage.getAgentsByCompany(company.id);
      const messages = await storage.getAgentMessages(company.id);
      const pendingMessages = messages.filter(m => m.status === "pending");

      if (pendingMessages.length > 0) {
        console.log(`[Worker] Processing ${pendingMessages.length} pending messages for ${company.name}`);
        
        for (const msg of pendingMessages) {
          if (!msg.receiverId) continue;
          
          const receiver = await storage.getAgent(msg.receiverId);
          const sender = await storage.getAgent(msg.senderId);
          if (!receiver || !sender) continue;

          await storage.createActivity({
            companyId: company.id,
            agentId: receiver.id,
            activityType: "task_start",
            title: `${receiver.name} started processing`,
            description: `Reviewing message from ${sender.name}: "${msg.content.substring(0, 100)}${msg.content.length > 100 ? "..." : ""}"`
          });
          broadcast("activity:created", { agentId: receiver.id, status: "processing" });
          broadcast("agent:status", { id: receiver.id, status: "processing" });
        }

        await processMessageQueue();

        for (const msg of pendingMessages) {
          if (!msg.receiverId) continue;
          const receiver = await storage.getAgent(msg.receiverId);
          if (!receiver) continue;

          await storage.createActivity({
            companyId: company.id,
            agentId: receiver.id,
            activityType: "task_complete",
            title: `${receiver.name} completed task`,
            description: `Finished processing and responded.`
          });
          broadcast("activity:created", { agentId: receiver.id, status: "idle" });
          broadcast("agent:status", { id: receiver.id, status: "idle" });
        }
      }
    }
  } catch (error) {
    console.error("[Worker] Error running agent tasks:", error);
  } finally {
    isRunning = false;
  }
}

export function startBackgroundWorker(intervalMs: number = 30000): void {
  if (workerId) {
    console.log("[Worker] Already running");
    return;
  }

  console.log(`[Worker] Starting background worker with ${intervalMs}ms interval`);
  
  runAgentTasks();
  
  workerId = setInterval(() => {
    runAgentTasks();
  }, intervalMs);
}

export function stopBackgroundWorker(): void {
  if (workerId) {
    clearInterval(workerId);
    workerId = null;
    console.log("[Worker] Stopped background worker");
  }
}

export function isWorkerRunning(): boolean {
  return workerId !== null;
}

export async function getWorkerStatus() {
  const companies = await storage.getCompanies();
  let totalPending = 0;
  
  for (const company of companies) {
    const messages = await storage.getAgentMessages(company.id);
    totalPending += messages.filter(m => m.status === "pending").length;
  }

  return {
    running: isWorkerRunning(),
    processing: isRunning,
    pendingTasks: totalPending
  };
}
