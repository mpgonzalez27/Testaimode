import type { Express } from "express";
import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { Client } from "@replit/object-storage";
import multer from "multer";
import OpenAI from "openai";
import { storage } from "./storage";
import { processCommand, createAgentForRole, agentCommunicate, generateImprovement, processMessageQueue, initiateAgentCollaboration, generateMarketingContent, generateFinancialRecord, processKickoffAnswer, createDevProject, generateCodeForProject, startAutonomousBuild } from "./aiAgents";
import { getWorkerStatus, startBackgroundWorker, stopBackgroundWorker, setBroadcast } from "./backgroundWorker";
import { handleRouteError, ValidationError, NotFoundError, assertDefined } from "./errors";
import { insertCompanySchema, insertAgentSchema, insertMemorySchema, insertImprovementSchema, insertMarketingContentSchema, insertFinancialTransactionSchema, insertTaskSchema, taskStatuses, taskPriorities, type Agent } from "@shared/schema";
import { z } from "zod";

// Validation schemas for endpoints that need stricter validation
const commandSchema = z.object({
  command: z.string().min(1, "Command is required").max(2000, "Command too long")
});

const agentCommunicateSchema = z.object({
  receiverId: z.string().uuid().optional(),
  message: z.string().min(1, "Message is required").max(5000, "Message too long"),
  messageType: z.enum(["direct", "broadcast", "task"]).optional().default("direct")
});

const collaborateSchema = z.object({
  taskDescription: z.string().min(1, "Task description is required").max(2000, "Task description too long"),
  initiatorRole: z.string().optional()
});

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } }); // 50MB limit

// Lazy initialization of object storage client
let objectStorage: Client | null = null;
function getObjectStorage(): Client {
  if (!objectStorage) {
    objectStorage = new Client();
  }
  return objectStorage;
}

// Store WebSocket connections for real-time updates
const clients: Set<WebSocket> = new Set();

export function broadcast(type: string, data: unknown) {
  const message = JSON.stringify({ type, data });
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// Helper to select relevant agents based on message content
function selectRelevantAgents(content: string, agents: Agent[]): Agent[] {
  const lowerContent = content.toLowerCase();
  const relevantRoles: string[] = [];
  
  // Keywords that map to specific roles
  if (lowerContent.includes("money") || lowerContent.includes("budget") || lowerContent.includes("finance") || lowerContent.includes("revenue") || lowerContent.includes("cost") || lowerContent.includes("profit")) {
    relevantRoles.push("CFO");
  }
  if (lowerContent.includes("legal") || lowerContent.includes("contract") || lowerContent.includes("compliance") || lowerContent.includes("law")) {
    relevantRoles.push("LEGAL");
  }
  if (lowerContent.includes("hire") || lowerContent.includes("team") || lowerContent.includes("employee") || lowerContent.includes("hr") || lowerContent.includes("staff")) {
    relevantRoles.push("HR");
  }
  if (lowerContent.includes("tech") || lowerContent.includes("system") || lowerContent.includes("software") || lowerContent.includes("infrastructure") || lowerContent.includes("security")) {
    relevantRoles.push("CTO");
  }
  if (lowerContent.includes("market") || lowerContent.includes("brand") || lowerContent.includes("campaign") || lowerContent.includes("customer") || lowerContent.includes("sales")) {
    relevantRoles.push("CMO");
  }
  if (lowerContent.includes("operation") || lowerContent.includes("process") || lowerContent.includes("efficiency") || lowerContent.includes("supply") || lowerContent.includes("logistics")) {
    relevantRoles.push("COO");
  }
  
  // CEO always gets a chance for strategic topics or if no specific role matched
  if (relevantRoles.length === 0 || lowerContent.includes("strategy") || lowerContent.includes("vision") || lowerContent.includes("growth") || lowerContent.includes("direction")) {
    relevantRoles.unshift("CEO");
  }
  
  // Get unique roles, limit to 3 agents
  const uniqueRoles = Array.from(new Set(relevantRoles)).slice(0, 3);
  
  // If still no matches, have CEO respond
  if (uniqueRoles.length === 0) {
    uniqueRoles.push("CEO");
  }
  
  return agents.filter(a => uniqueRoles.includes(a.role));
}

// Helper to get role-specific context
function getRoleContext(role: string): string {
  const contexts: Record<string, string> = {
    "CEO": "Company strategy, vision, major decisions, and overall direction",
    "CFO": "Financial matters, budgets, revenue, costs, and financial planning",
    "CTO": "Technology, systems, infrastructure, security, and technical decisions",
    "CMO": "Marketing, branding, customer acquisition, and market positioning",
    "COO": "Operations, processes, efficiency, and day-to-day business execution",
    "HR": "People, hiring, team culture, employee matters, and organizational structure",
    "LEGAL": "Legal matters, contracts, compliance, and risk management"
  };
  return contexts[role] || "General business matters";
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<void> {
  // Set up broadcast for background worker
  setBroadcast(broadcast);
  
  // Start background worker (runs every 30 seconds)
  startBackgroundWorker(30000);
  
  // ============ Worker Status ============
  app.get("/api/worker/status", async (req, res) => {
    try {
      const status = await getWorkerStatus();
      res.json(status);
    } catch (error) {
      console.error("Error getting worker status:", error);
      res.status(500).json({ error: "Failed to get worker status" });
    }
  });

  app.post("/api/worker/trigger", async (req, res) => {
    try {
      await processMessageQueue();
      const status = await getWorkerStatus();
      res.json({ triggered: true, ...status });
    } catch (error) {
      console.error("Error triggering worker:", error);
      res.status(500).json({ error: "Failed to trigger worker" });
    }
  });

  // ============ Companies ============
  app.get("/api/companies", async (req, res) => {
    try {
      const companies = await storage.getCompanies();
      res.json(companies);
    } catch (error) {
      console.error("Error fetching companies:", error);
      res.status(500).json({ error: "Failed to fetch companies" });
    }
  });

  app.get("/api/companies/:id", async (req, res) => {
    try {
      const company = await storage.getCompany(req.params.id);
      if (!company) {
        return res.status(404).json({ error: "Company not found" });
      }
      res.json(company);
    } catch (error) {
      console.error("Error fetching company:", error);
      res.status(500).json({ error: "Failed to fetch company" });
    }
  });

  app.post("/api/companies", async (req, res) => {
    try {
      const { roles, ...companyData } = req.body;
      const parsed = insertCompanySchema.safeParse(companyData);
      
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const company = await storage.createCompany(parsed.data);

      // Create agents for the specified roles
      if (roles && Array.isArray(roles)) {
        for (const role of roles) {
          await createAgentForRole(company.id, role);
        }
      }

      // Log activity
      await storage.createActivity({
        companyId: company.id,
        activityType: "system",
        title: `${company.name} created`,
        description: `New company established${roles ? ` with ${roles.length} agents` : ""}`
      });

      broadcast("company:created", company);
      res.status(201).json(company);
    } catch (error) {
      console.error("Error creating company:", error);
      res.status(500).json({ error: "Failed to create company" });
    }
  });

  app.patch("/api/companies/:id", async (req, res) => {
    try {
      const company = await storage.updateCompany(req.params.id, req.body);
      if (!company) {
        return res.status(404).json({ error: "Company not found" });
      }

      await storage.createActivity({
        companyId: company.id,
        activityType: "system",
        title: `${company.name} updated`,
        description: `Company status changed to ${req.body.status || "updated"}`
      });

      broadcast("company:updated", company);
      res.json(company);
    } catch (error) {
      console.error("Error updating company:", error);
      res.status(500).json({ error: "Failed to update company" });
    }
  });

  app.delete("/api/companies/:id", async (req, res) => {
    try {
      await storage.deleteCompany(req.params.id);
      broadcast("company:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting company:", error);
      res.status(500).json({ error: "Failed to delete company" });
    }
  });

  // ============ Agents ============
  app.get("/api/agents", async (req, res) => {
    try {
      const agents = await storage.getAgents();
      res.json(agents);
    } catch (error) {
      console.error("Error fetching agents:", error);
      res.status(500).json({ error: "Failed to fetch agents" });
    }
  });

  app.get("/api/agents/:id", async (req, res) => {
    try {
      const agent = await storage.getAgent(req.params.id);
      if (!agent) {
        return res.status(404).json({ error: "Agent not found" });
      }
      res.json(agent);
    } catch (error) {
      console.error("Error fetching agent:", error);
      res.status(500).json({ error: "Failed to fetch agent" });
    }
  });

  app.post("/api/agents", async (req, res) => {
    try {
      const parsed = insertAgentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const agent = await storage.createAgent(parsed.data);
      broadcast("agent:created", agent);
      res.status(201).json(agent);
    } catch (error) {
      console.error("Error creating agent:", error);
      res.status(500).json({ error: "Failed to create agent" });
    }
  });

  app.patch("/api/agents/:id", async (req, res) => {
    try {
      const agent = await storage.updateAgent(req.params.id, req.body);
      if (!agent) {
        return res.status(404).json({ error: "Agent not found" });
      }
      broadcast("agent:updated", agent);
      res.json(agent);
    } catch (error) {
      console.error("Error updating agent:", error);
      res.status(500).json({ error: "Failed to update agent" });
    }
  });

  // Agent communication
  app.post("/api/agents/:id/communicate", async (req, res) => {
    try {
      const parsed = agentCommunicateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError("Invalid communication request", parsed.error.errors.map(e => e.message));
      }

      const { receiverId, message, messageType } = parsed.data;
      const response = await agentCommunicate(req.params.id, receiverId ?? null, message, messageType);
      broadcast("agent:communication", { senderId: req.params.id, receiverId, message });
      broadcast("activity:new", {});
      res.json(response);
    } catch (error) {
      handleRouteError(res, error, "Failed to communicate");
    }
  });

  // Agent collaboration - initiate multi-agent task
  app.post("/api/companies/:id/collaborate", async (req, res) => {
    try {
      const parsed = collaborateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError("Invalid collaboration request", parsed.error.errors.map(e => e.message));
      }

      const { taskDescription, initiatorRole } = parsed.data;
      const result = await initiateAgentCollaboration(req.params.id, taskDescription, initiatorRole);
      broadcast("activity:new", {});
      res.json(result);
    } catch (error) {
      handleRouteError(res, error, "Failed to initiate collaboration");
    }
  });

  // Process pending agent messages
  app.post("/api/messages/process", async (req, res) => {
    try {
      await processMessageQueue();
      broadcast("activity:new", {});
      res.json({ success: true, message: "Message queue processed" });
    } catch (error) {
      console.error("Error processing message queue:", error);
      res.status(500).json({ error: "Failed to process message queue" });
    }
  });

  // Get agent messages for a company
  app.get("/api/companies/:id/messages", async (req, res) => {
    try {
      const messages = await storage.getAgentMessages(req.params.id);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  // ============ Activities ============
  app.get("/api/activities", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      const activities = await storage.getActivities(limit);
      res.json(activities);
    } catch (error) {
      console.error("Error fetching activities:", error);
      res.status(500).json({ error: "Failed to fetch activities" });
    }
  });

  // ============ Memories ============
  app.get("/api/memories", async (req, res) => {
    try {
      const memories = await storage.getMemories();
      res.json(memories);
    } catch (error) {
      console.error("Error fetching memories:", error);
      res.status(500).json({ error: "Failed to fetch memories" });
    }
  });

  app.post("/api/memories", async (req, res) => {
    try {
      const parsed = insertMemorySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const memory = await storage.createMemory(parsed.data);
      broadcast("memory:created", memory);
      res.status(201).json(memory);
    } catch (error) {
      console.error("Error creating memory:", error);
      res.status(500).json({ error: "Failed to create memory" });
    }
  });

  app.patch("/api/memories/:id", async (req, res) => {
    try {
      const memory = await storage.updateMemory(req.params.id, req.body);
      if (!memory) {
        return res.status(404).json({ error: "Memory not found" });
      }
      broadcast("memory:updated", memory);
      res.json(memory);
    } catch (error) {
      console.error("Error updating memory:", error);
      res.status(500).json({ error: "Failed to update memory" });
    }
  });

  app.delete("/api/memories/:id", async (req, res) => {
    try {
      await storage.deleteMemory(req.params.id);
      broadcast("memory:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting memory:", error);
      res.status(500).json({ error: "Failed to delete memory" });
    }
  });

  // ============ Improvements ============
  app.get("/api/improvements", async (req, res) => {
    try {
      const improvements = await storage.getImprovements();
      res.json(improvements);
    } catch (error) {
      console.error("Error fetching improvements:", error);
      res.status(500).json({ error: "Failed to fetch improvements" });
    }
  });

  app.post("/api/improvements", async (req, res) => {
    try {
      const parsed = insertImprovementSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const improvement = await storage.createImprovement(parsed.data);
      broadcast("improvement:created", improvement);
      res.status(201).json(improvement);
    } catch (error) {
      console.error("Error creating improvement:", error);
      res.status(500).json({ error: "Failed to create improvement" });
    }
  });

  app.patch("/api/improvements/:id", async (req, res) => {
    try {
      const improvement = await storage.updateImprovement(req.params.id, req.body);
      if (!improvement) {
        return res.status(404).json({ error: "Improvement not found" });
      }

      await storage.createActivity({
        companyId: improvement.companyId,
        activityType: "system",
        title: `Improvement ${req.body.status}`,
        description: improvement.title
      });

      broadcast("improvement:updated", improvement);
      res.json(improvement);
    } catch (error) {
      console.error("Error updating improvement:", error);
      res.status(500).json({ error: "Failed to update improvement" });
    }
  });

  // Generate improvement from specific agent
  app.post("/api/agents/:id/suggest-improvement", async (req, res) => {
    try {
      const improvement = await generateImprovement(req.params.id);
      if (!improvement) {
        return res.status(500).json({ error: "Failed to generate improvement" });
      }
      broadcast("improvement:created", improvement);
      res.status(201).json(improvement);
    } catch (error) {
      console.error("Error generating improvement:", error);
      res.status(500).json({ error: "Failed to generate improvement" });
    }
  });

  // Generate improvements from all agents
  app.post("/api/improvements/generate", async (req, res) => {
    try {
      const agents = await storage.getAgents();
      if (agents.length === 0) {
        return res.json({ message: "No agents available to generate improvements", count: 0 });
      }

      // Pick one random agent to generate an improvement
      const randomAgent = agents[Math.floor(Math.random() * agents.length)];
      const improvement = await generateImprovement(randomAgent.id);
      
      if (improvement) {
        broadcast("improvement:created", improvement);
        broadcast("activity:new", {});
        res.json({ 
          message: `${randomAgent.name} analyzed the system and suggested an improvement`,
          improvement 
        });
      } else {
        res.json({ message: "No new improvements identified at this time" });
      }
    } catch (error) {
      console.error("Error generating improvements:", error);
      res.status(500).json({ error: "Failed to generate improvements" });
    }
  });

  // ============ Commands ============
  app.get("/api/commands", async (req, res) => {
    try {
      const commands = await storage.getBoardCommands();
      res.json(commands);
    } catch (error) {
      console.error("Error fetching commands:", error);
      res.status(500).json({ error: "Failed to fetch commands" });
    }
  });

  app.post("/api/commands", async (req, res) => {
    try {
      const parsed = commandSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError("Invalid command", parsed.error.errors.map(e => e.message));
      }

      const { command } = parsed.data;

      const commandRecord = await storage.createBoardCommand({
        command,
        status: "processing"
      });

      broadcast("command:created", commandRecord);

      try {
        const result = await processCommand(command);

        await storage.updateBoardCommand(commandRecord.id, {
          status: "completed",
          result: result.message,
          completedAt: new Date()
        });

        broadcast("command:completed", { id: commandRecord.id, result: result.message });
        broadcast("activity:new", {});

        res.json({
          id: commandRecord.id,
          message: result.message,
          company: result.company
        });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        await storage.updateBoardCommand(commandRecord.id, {
          status: "failed",
          result: errorMessage
        });

        broadcast("command:failed", { id: commandRecord.id, error: errorMessage });
        throw error;
      }
    } catch (error) {
      handleRouteError(res, error, "Failed to process command");
    }
  });

  // ============ Files ============
  app.get("/api/files", async (req, res) => {
    try {
      const files = await storage.getFiles();
      res.json(files);
    } catch (error) {
      console.error("Error fetching files:", error);
      res.status(500).json({ error: "Failed to fetch files" });
    }
  });

  app.get("/api/files/:id", async (req, res) => {
    try {
      const file = await storage.getFile(req.params.id);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      res.json(file);
    } catch (error) {
      console.error("Error fetching file:", error);
      res.status(500).json({ error: "Failed to fetch file" });
    }
  });

  app.get("/api/files/:id/download", async (req, res) => {
    try {
      const file = await storage.getFile(req.params.id);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      const { ok, value, error } = await getObjectStorage().downloadAsBytes(file.path);
      if (!ok) {
        console.error("Download failed:", error);
        return res.status(500).json({ error: "Failed to download file" });
      }

      res.setHeader("Content-Type", file.mimeType || "application/octet-stream");
      res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
      res.send(Buffer.from(value));
    } catch (error) {
      console.error("Error downloading file:", error);
      res.status(500).json({ error: "Failed to download file" });
    }
  });

  app.post("/api/files/upload", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { companyId, agentId, category, isPublic } = req.body;
      const fileName = req.file.originalname;
      const fileBuffer = req.file.buffer;
      const mimeType = req.file.mimetype;
      const size = req.file.size;

      // Determine storage path
      const basePath = isPublic === "true" ? "public" : ".private";
      const timestamp = Date.now();
      const storagePath = `${basePath}/${timestamp}-${fileName}`;

      // Upload to object storage
      const { ok, error } = await getObjectStorage().uploadFromBytes(storagePath, fileBuffer);
      if (!ok) {
        console.error("Upload failed:", error);
        return res.status(500).json({ error: "Failed to upload file to storage" });
      }

      // Save file record to database
      const file = await storage.createFile({
        companyId: companyId || null,
        agentId: agentId || null,
        name: fileName,
        path: storagePath,
        mimeType,
        size,
        category: category || "document",
        isPublic: isPublic === "true"
      });

      // Log activity
      await storage.createActivity({
        companyId: companyId || undefined,
        agentId: agentId || undefined,
        activityType: "system",
        title: "File uploaded",
        description: `${fileName} was uploaded`
      });

      broadcast("file:created", file);
      res.status(201).json(file);
    } catch (error) {
      console.error("Error uploading file:", error);
      res.status(500).json({ error: "Failed to upload file" });
    }
  });

  app.delete("/api/files/:id", async (req, res) => {
    try {
      const file = await storage.getFile(req.params.id);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      // Delete from object storage
      const { ok, error } = await getObjectStorage().delete(file.path);
      if (!ok) {
        console.error("Delete from storage failed:", error);
      }

      // Delete from database
      await storage.deleteFile(req.params.id);
      broadcast("file:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting file:", error);
      res.status(500).json({ error: "Failed to delete file" });
    }
  });

  // ============ Marketing Content ============
  app.get("/api/marketing-content", async (req, res) => {
    try {
      const content = await storage.getMarketingContent();
      res.json(content);
    } catch (error) {
      console.error("Error fetching marketing content:", error);
      res.status(500).json({ error: "Failed to fetch marketing content" });
    }
  });

  app.get("/api/marketing-content/:id", async (req, res) => {
    try {
      const content = await storage.getMarketingContentItem(req.params.id);
      if (!content) {
        return res.status(404).json({ error: "Content not found" });
      }
      res.json(content);
    } catch (error) {
      console.error("Error fetching marketing content:", error);
      res.status(500).json({ error: "Failed to fetch marketing content" });
    }
  });

  app.post("/api/marketing-content", async (req, res) => {
    try {
      const parsed = insertMarketingContentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const content = await storage.createMarketingContent(parsed.data);
      broadcast("marketing:created", content);
      res.status(201).json(content);
    } catch (error) {
      console.error("Error creating marketing content:", error);
      res.status(500).json({ error: "Failed to create marketing content" });
    }
  });

  app.post("/api/marketing-content/generate", async (req, res) => {
    try {
      const { companyId, contentType, platform, prompt } = req.body;
      
      if (!companyId || !contentType) {
        return res.status(400).json({ error: "Company ID and content type are required" });
      }

      // Find the CMO agent for this company
      const agents = await storage.getAgentsByCompany(companyId);
      const cmoAgent = agents.find(a => a.role === "CMO");
      
      if (!cmoAgent) {
        return res.status(400).json({ error: "No CMO agent found for this company. Create a CMO agent first." });
      }

      const content = await generateMarketingContent(cmoAgent.id, contentType, platform, prompt);
      if (!content) {
        return res.status(500).json({ error: "Failed to generate marketing content" });
      }

      broadcast("marketing:created", content);
      broadcast("activity:new", {});
      res.status(201).json(content);
    } catch (error) {
      console.error("Error generating marketing content:", error);
      res.status(500).json({ error: "Failed to generate marketing content" });
    }
  });

  app.patch("/api/marketing-content/:id", async (req, res) => {
    try {
      const existing = await storage.getMarketingContentItem(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Content not found" });
      }

      // Only allow safe fields to be updated
      const allowedFields = ["title", "content", "status", "platform", "metadata"];
      const validStatuses = ["draft", "reviewed", "approved", "published"];
      const updateData: Record<string, unknown> = {};

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          if (field === "status" && !validStatuses.includes(req.body.status)) {
            return res.status(400).json({ error: `Invalid status: ${req.body.status}` });
          }
          updateData[field] = req.body[field];
        }
      }

      const content = await storage.updateMarketingContent(req.params.id, updateData);
      broadcast("marketing:updated", content);
      res.json(content);
    } catch (error) {
      console.error("Error updating marketing content:", error);
      res.status(500).json({ error: "Failed to update marketing content" });
    }
  });

  app.delete("/api/marketing-content/:id", async (req, res) => {
    try {
      await storage.deleteMarketingContent(req.params.id);
      broadcast("marketing:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting marketing content:", error);
      res.status(500).json({ error: "Failed to delete marketing content" });
    }
  });

  // Financial Transactions (Accounting)
  app.get("/api/financial-transactions", async (req, res) => {
    try {
      const transactions = await storage.getFinancialTransactions();
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching financial transactions:", error);
      res.status(500).json({ error: "Failed to fetch financial transactions" });
    }
  });

  app.get("/api/financial-transactions/company/:companyId", async (req, res) => {
    try {
      const transactions = await storage.getFinancialTransactionsByCompany(req.params.companyId);
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching company transactions:", error);
      res.status(500).json({ error: "Failed to fetch company transactions" });
    }
  });

  app.get("/api/financial-transactions/:id", async (req, res) => {
    try {
      const transaction = await storage.getFinancialTransaction(req.params.id);
      if (!transaction) {
        return res.status(404).json({ error: "Transaction not found" });
      }
      res.json(transaction);
    } catch (error) {
      console.error("Error fetching transaction:", error);
      res.status(500).json({ error: "Failed to fetch transaction" });
    }
  });

  app.post("/api/financial-transactions", async (req, res) => {
    try {
      // Extended schema with enum validation and amount coercion
      const validTypes = ["revenue", "expense", "investment", "loan", "transfer"] as const;
      const validCategories = ["sales", "payroll", "marketing", "operations", "legal", "technology", "other"] as const;
      const validStatuses = ["pending", "approved", "completed", "rejected"] as const;

      const createTransactionSchema = insertFinancialTransactionSchema.extend({
        transactionType: z.enum(validTypes),
        category: z.enum(validCategories),
        status: z.enum(validStatuses).optional().default("pending"),
        amount: z.string().refine(val => {
          const num = parseFloat(val);
          return Number.isFinite(num) && num > 0;
        }, { message: "Amount must be a positive number" }),
        currency: z.string().optional().default("USD"),
        metadata: z.record(z.unknown()).optional().default({})
      });

      const parseResult = createTransactionSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.errors.map(e => e.message).join(", ")
        });
      }

      const validData = parseResult.data;
      const amount = parseFloat(validData.amount);

      const transaction = await storage.createFinancialTransaction({
        companyId: validData.companyId ?? null,
        agentId: validData.agentId ?? null,
        transactionType: validData.transactionType,
        category: validData.category,
        amount: amount.toFixed(2),
        currency: validData.currency,
        description: validData.description,
        vendor: validData.vendor ?? null,
        reference: validData.reference ?? null,
        status: validData.status,
        transactionDate: validData.transactionDate ?? new Date(),
        metadata: validData.metadata ?? {}
      });
      broadcast("transaction:created", transaction);
      res.status(201).json(transaction);
    } catch (error) {
      console.error("Error creating transaction:", error);
      res.status(500).json({ error: "Failed to create transaction" });
    }
  });

  app.post("/api/financial-transactions/generate", async (req, res) => {
    try {
      const { companyId, prompt } = req.body;
      if (!companyId || !prompt) {
        return res.status(400).json({ error: "companyId and prompt are required" });
      }

      const result = await generateFinancialRecord(companyId, prompt);
      if (!result) {
        return res.status(500).json({ error: "Failed to generate financial record" });
      }

      broadcast("transaction:created", result);
      res.status(201).json(result);
    } catch (error) {
      console.error("Error generating financial record:", error);
      res.status(500).json({ error: "Failed to generate financial record" });
    }
  });

  app.patch("/api/financial-transactions/:id", async (req, res) => {
    try {
      const existing = await storage.getFinancialTransaction(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Transaction not found" });
      }

      // Only allow safe fields to be updated (not companyId, agentId, id)
      const allowedFields = ["description", "vendor", "reference", "status", "metadata"];
      const validStatuses = ["pending", "approved", "completed", "rejected"];
      
      // Status transition validation
      const validTransitions: Record<string, string[]> = {
        pending: ["approved", "rejected"],
        approved: ["completed", "rejected"],
        completed: [],
        rejected: []
      };

      const updateData: Record<string, unknown> = {};

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          if (field === "status") {
            if (!validStatuses.includes(req.body.status)) {
              return res.status(400).json({ error: `Invalid status: ${req.body.status}` });
            }
            const allowed = validTransitions[existing.status] || [];
            if (!allowed.includes(req.body.status)) {
              return res.status(400).json({ 
                error: `Cannot transition from ${existing.status} to ${req.body.status}` 
              });
            }
          }
          updateData[field] = req.body[field];
        }
      }

      const transaction = await storage.updateFinancialTransaction(req.params.id, updateData);
      broadcast("transaction:updated", transaction);
      res.json(transaction);
    } catch (error) {
      console.error("Error updating transaction:", error);
      res.status(500).json({ error: "Failed to update transaction" });
    }
  });

  app.delete("/api/financial-transactions/:id", async (req, res) => {
    try {
      await storage.deleteFinancialTransaction(req.params.id);
      broadcast("transaction:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting transaction:", error);
      res.status(500).json({ error: "Failed to delete transaction" });
    }
  });

  // Financial summary endpoint
  app.get("/api/financial-summary/:companyId", async (req, res) => {
    try {
      const transactions = await storage.getFinancialTransactionsByCompany(req.params.companyId);
      
      const summary = {
        totalRevenue: 0,
        totalExpenses: 0,
        netIncome: 0,
        pendingTransactions: 0,
        byCategory: {} as Record<string, number>,
      };

      for (const t of transactions) {
        const parsed = parseFloat(t.amount);
        const amount = Number.isFinite(parsed) ? parsed : 0;
        if (t.transactionType === "revenue") {
          summary.totalRevenue += amount;
        } else if (t.transactionType === "expense") {
          summary.totalExpenses += amount;
        }
        if (t.status === "pending") {
          summary.pendingTransactions++;
        }
        if (!summary.byCategory[t.category]) {
          summary.byCategory[t.category] = 0;
        }
        summary.byCategory[t.category] += t.transactionType === "expense" ? -amount : amount;
      }

      summary.netIncome = summary.totalRevenue - summary.totalExpenses;
      res.json(summary);
    } catch (error) {
      console.error("Error fetching financial summary:", error);
      res.status(500).json({ error: "Failed to fetch financial summary" });
    }
  });

  // Calendar Events API
  app.get("/api/calendar-events", async (req, res) => {
    try {
      const companyId = req.query.companyId as string | undefined;
      const events = companyId 
        ? await storage.getCalendarEventsByCompany(companyId)
        : await storage.getCalendarEvents();
      res.json(events);
    } catch (error) {
      console.error("Error fetching calendar events:", error);
      res.status(500).json({ error: "Failed to fetch calendar events" });
    }
  });

  app.get("/api/calendar-events/:id", async (req, res) => {
    try {
      const event = await storage.getCalendarEvent(req.params.id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json(event);
    } catch (error) {
      console.error("Error fetching calendar event:", error);
      res.status(500).json({ error: "Failed to fetch calendar event" });
    }
  });

  app.post("/api/calendar-events", async (req, res) => {
    try {
      const validTypes = ["meeting", "deadline", "milestone", "review", "task"] as const;
      const validPriorities = ["low", "medium", "high", "critical"] as const;
      const validStatuses = ["scheduled", "in_progress", "completed", "cancelled"] as const;

      if (!req.body.title) {
        return res.status(400).json({ error: "Title is required" });
      }
      if (!req.body.eventType || !validTypes.includes(req.body.eventType)) {
        return res.status(400).json({ error: "Valid event type is required" });
      }
      if (!req.body.startDate) {
        return res.status(400).json({ error: "Start date is required" });
      }
      if (req.body.priority && !validPriorities.includes(req.body.priority)) {
        return res.status(400).json({ error: "Invalid priority" });
      }
      if (req.body.status && !validStatuses.includes(req.body.status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      const event = await storage.createCalendarEvent({
        companyId: req.body.companyId || null,
        agentId: req.body.agentId || null,
        title: req.body.title,
        description: req.body.description || null,
        eventType: req.body.eventType,
        startDate: new Date(req.body.startDate),
        endDate: req.body.endDate ? new Date(req.body.endDate) : null,
        allDay: req.body.allDay || false,
        priority: req.body.priority || "medium",
        status: req.body.status || "scheduled",
        location: req.body.location || null,
        attendees: req.body.attendees || [],
        reminders: req.body.reminders || [],
        metadata: req.body.metadata || {}
      });
      broadcast("event:created", event);
      res.status(201).json(event);
    } catch (error) {
      console.error("Error creating calendar event:", error);
      res.status(500).json({ error: "Failed to create calendar event" });
    }
  });

  app.patch("/api/calendar-events/:id", async (req, res) => {
    try {
      const existing = await storage.getCalendarEvent(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Event not found" });
      }

      const allowedFields = ["title", "description", "startDate", "endDate", "allDay", "priority", "status", "location", "attendees", "reminders", "metadata"];
      const updateData: Record<string, unknown> = {};

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          if (field === "startDate" || field === "endDate") {
            updateData[field] = new Date(req.body[field]);
          } else {
            updateData[field] = req.body[field];
          }
        }
      }

      const event = await storage.updateCalendarEvent(req.params.id, updateData);
      broadcast("event:updated", event);
      res.json(event);
    } catch (error) {
      console.error("Error updating calendar event:", error);
      res.status(500).json({ error: "Failed to update calendar event" });
    }
  });

  app.delete("/api/calendar-events/:id", async (req, res) => {
    try {
      await storage.deleteCalendarEvent(req.params.id);
      broadcast("event:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting calendar event:", error);
      res.status(500).json({ error: "Failed to delete calendar event" });
    }
  });

  // Agent Metrics API
  app.get("/api/agent-metrics", async (req, res) => {
    try {
      const agentId = req.query.agentId as string | undefined;
      const metrics = agentId 
        ? await storage.getAgentMetricsByAgent(agentId)
        : await storage.getAgentMetrics();
      res.json(metrics);
    } catch (error) {
      console.error("Error fetching agent metrics:", error);
      res.status(500).json({ error: "Failed to fetch agent metrics" });
    }
  });

  app.post("/api/agent-metrics", async (req, res) => {
    try {
      const validTypes = ["response_time", "task_completion", "accuracy", "collaboration"] as const;

      if (!req.body.agentId) {
        return res.status(400).json({ error: "Agent ID is required" });
      }
      if (!req.body.metricType || !validTypes.includes(req.body.metricType)) {
        return res.status(400).json({ error: "Valid metric type is required" });
      }
      if (req.body.value === undefined || typeof req.body.value !== "number") {
        return res.status(400).json({ error: "Numeric value is required" });
      }

      const metric = await storage.createAgentMetric({
        agentId: req.body.agentId,
        metricType: req.body.metricType,
        value: req.body.value.toString(),
        context: req.body.context || null,
        metadata: req.body.metadata || {}
      });
      res.status(201).json(metric);
    } catch (error) {
      console.error("Error creating agent metric:", error);
      res.status(500).json({ error: "Failed to create agent metric" });
    }
  });

  // Knowledge Base API
  app.get("/api/knowledge", async (req, res) => {
    try {
      const companyId = req.query.companyId as string | undefined;
      const shared = req.query.shared === "true";
      
      let entries;
      if (shared) {
        entries = await storage.getSharedKnowledge();
      } else if (companyId) {
        entries = await storage.getKnowledgeByCompany(companyId);
      } else {
        entries = await storage.getKnowledgeEntries();
      }
      res.json(entries);
    } catch (error) {
      console.error("Error fetching knowledge entries:", error);
      res.status(500).json({ error: "Failed to fetch knowledge entries" });
    }
  });

  app.get("/api/knowledge/:id", async (req, res) => {
    try {
      const entry = await storage.getKnowledgeEntry(req.params.id);
      if (!entry) {
        return res.status(404).json({ error: "Knowledge entry not found" });
      }
      res.json(entry);
    } catch (error) {
      console.error("Error fetching knowledge entry:", error);
      res.status(500).json({ error: "Failed to fetch knowledge entry" });
    }
  });

  app.post("/api/knowledge", async (req, res) => {
    try {
      const validCategories = ["strategy", "process", "insight", "best_practice"] as const;

      if (!req.body.title) {
        return res.status(400).json({ error: "Title is required" });
      }
      if (!req.body.content) {
        return res.status(400).json({ error: "Content is required" });
      }
      if (!req.body.category || !validCategories.includes(req.body.category)) {
        return res.status(400).json({ error: "Valid category is required" });
      }

      const entry = await storage.createKnowledgeEntry({
        companyId: req.body.companyId || null,
        agentId: req.body.agentId || null,
        category: req.body.category,
        title: req.body.title,
        content: req.body.content,
        tags: req.body.tags || [],
        successScore: req.body.successScore || 0,
        usageCount: 0,
        isShared: req.body.isShared || false
      });
      broadcast("knowledge:created", entry);
      res.status(201).json(entry);
    } catch (error) {
      console.error("Error creating knowledge entry:", error);
      res.status(500).json({ error: "Failed to create knowledge entry" });
    }
  });

  app.patch("/api/knowledge/:id", async (req, res) => {
    try {
      const existing = await storage.getKnowledgeEntry(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Knowledge entry not found" });
      }

      const allowedFields = ["title", "content", "tags", "successScore", "usageCount", "isShared"];
      const updateData: Record<string, unknown> = {};

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updateData[field] = req.body[field];
        }
      }

      const entry = await storage.updateKnowledgeEntry(req.params.id, updateData);
      broadcast("knowledge:updated", entry);
      res.json(entry);
    } catch (error) {
      console.error("Error updating knowledge entry:", error);
      res.status(500).json({ error: "Failed to update knowledge entry" });
    }
  });

  app.delete("/api/knowledge/:id", async (req, res) => {
    try {
      await storage.deleteKnowledgeEntry(req.params.id);
      broadcast("knowledge:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting knowledge entry:", error);
      res.status(500).json({ error: "Failed to delete knowledge entry" });
    }
  });

  // Tasks - trackable work items for agents
  app.get("/api/tasks", async (req, res) => {
    try {
      const status = req.query.status as string | undefined;
      const filter = req.query.filter as string | undefined;
      const companyId = req.query.companyId as string | undefined;
      
      let taskList;
      if (filter === "outstanding") {
        taskList = await storage.getOutstandingTasks();
      } else if (filter === "blocked") {
        taskList = await storage.getBlockedTasks();
      } else if (filter === "completed") {
        const limit = parseInt(req.query.limit as string) || 50;
        taskList = await storage.getCompletedTasks(limit);
      } else if (status) {
        taskList = await storage.getTasksByStatus(status);
      } else if (companyId) {
        taskList = await storage.getTasksByCompany(companyId);
      } else {
        taskList = await storage.getTasks();
      }
      res.json(taskList);
    } catch (error) {
      console.error("Error fetching tasks:", error);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  app.get("/api/tasks/:id", async (req, res) => {
    try {
      const task = await storage.getTask(req.params.id);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      console.error("Error fetching task:", error);
      res.status(500).json({ error: "Failed to fetch task" });
    }
  });

  app.post("/api/tasks", async (req, res) => {
    try {
      const createTaskSchema = insertTaskSchema.extend({
        status: z.enum(taskStatuses).optional().default("pending"),
        priority: z.enum(taskPriorities).optional().default("medium"),
        source: z.enum(["agent", "board", "system"]).optional().default("board"),
        metadata: z.record(z.unknown()).optional().default({})
      });

      const parseResult = createTaskSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(", ")
        });
      }

      const validData = parseResult.data;
      const task = await storage.createTask({
        companyId: validData.companyId ?? null,
        agentId: validData.agentId ?? null,
        title: validData.title,
        description: validData.description ?? null,
        status: validData.status,
        priority: validData.priority,
        blockedReason: validData.blockedReason ?? null,
        source: validData.source,
        dueDate: validData.dueDate ?? null,
        metadata: validData.metadata
      });
      broadcast("task:created", task);
      res.status(201).json(task);
    } catch (error) {
      console.error("Error creating task:", error);
      res.status(500).json({ error: "Failed to create task" });
    }
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    try {
      const existing = await storage.getTask(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Task not found" });
      }

      const updateTaskSchema = z.object({
        title: z.string().optional(),
        description: z.string().nullable().optional(),
        status: z.enum(taskStatuses).optional(),
        priority: z.enum(taskPriorities).optional(),
        blockedReason: z.string().nullable().optional(),
        dueDate: z.string().datetime().nullable().optional(),
        metadata: z.record(z.unknown()).optional()
      });

      const parseResult = updateTaskSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(", ")
        });
      }

      const validData = parseResult.data;
      const updateData: Record<string, unknown> = {};

      if (validData.title !== undefined) updateData.title = validData.title;
      if (validData.description !== undefined) updateData.description = validData.description;
      if (validData.status !== undefined) updateData.status = validData.status;
      if (validData.priority !== undefined) updateData.priority = validData.priority;
      if (validData.blockedReason !== undefined) updateData.blockedReason = validData.blockedReason;
      if (validData.dueDate !== undefined) updateData.dueDate = validData.dueDate ? new Date(validData.dueDate) : null;
      if (validData.metadata !== undefined) updateData.metadata = validData.metadata;

      const task = await storage.updateTask(req.params.id, updateData);
      broadcast("task:updated", task);
      res.json(task);
    } catch (error) {
      console.error("Error updating task:", error);
      res.status(500).json({ error: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    try {
      await storage.deleteTask(req.params.id);
      broadcast("task:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting task:", error);
      res.status(500).json({ error: "Failed to delete task" });
    }
  });

  app.post("/api/tasks/:id/answer", async (req, res) => {
    try {
      const answerSchema = z.object({
        answer: z.string().min(1, "Answer cannot be empty")
      });

      const parseResult = answerSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(", ")
        });
      }

      const task = await storage.getTask(req.params.id);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }

      if (task.status !== "blocked_user") {
        return res.status(400).json({ error: "Task is not waiting for user input" });
      }

      await processKickoffAnswer(req.params.id, parseResult.data.answer);
      
      const updatedTask = await storage.getTask(req.params.id);
      broadcast("task:updated", updatedTask);
      res.json({ success: true, task: updatedTask });
    } catch (error) {
      console.error("Error answering task:", error);
      res.status(500).json({ error: "Failed to process answer" });
    }
  });

  // ============ Development Projects ============
  app.get("/api/dev-projects", async (req, res) => {
    try {
      const { companyId } = req.query;
      const projects = companyId 
        ? await storage.getDevProjectsByCompany(companyId as string)
        : await storage.getDevProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching dev projects:", error);
      res.status(500).json({ error: "Failed to fetch dev projects" });
    }
  });

  app.get("/api/dev-projects/:id", async (req, res) => {
    try {
      const project = await storage.getDevProject(req.params.id);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching dev project:", error);
      res.status(500).json({ error: "Failed to fetch dev project" });
    }
  });

  app.post("/api/dev-projects", async (req, res) => {
    try {
      const createProjectSchema = z.object({
        companyId: z.string().uuid(),
        name: z.string().min(1),
        description: z.string().optional(),
        projectType: z.enum(["web_app", "api", "mobile_app", "library", "script"]).optional(),
        techStack: z.array(z.string()).optional()
      });

      const parseResult = createProjectSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(", ")
        });
      }

      const { companyId, name, description, projectType, techStack } = parseResult.data;
      const project = await createDevProject(
        companyId, 
        name, 
        description || "", 
        projectType || "web_app", 
        techStack || ["typescript", "react"]
      );

      broadcast("devProject:created", project);
      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating dev project:", error);
      res.status(500).json({ error: "Failed to create dev project" });
    }
  });

  app.patch("/api/dev-projects/:id", async (req, res) => {
    try {
      const project = await storage.updateDevProject(req.params.id, req.body);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      broadcast("devProject:updated", project);
      res.json(project);
    } catch (error) {
      console.error("Error updating dev project:", error);
      res.status(500).json({ error: "Failed to update dev project" });
    }
  });

  app.delete("/api/dev-projects/:id", async (req, res) => {
    try {
      await storage.deleteDevProject(req.params.id);
      broadcast("devProject:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting dev project:", error);
      res.status(500).json({ error: "Failed to delete dev project" });
    }
  });

  // Development Files
  app.get("/api/dev-projects/:projectId/files", async (req, res) => {
    try {
      const files = await storage.getDevFiles(req.params.projectId);
      res.json(files);
    } catch (error) {
      console.error("Error fetching dev files:", error);
      res.status(500).json({ error: "Failed to fetch dev files" });
    }
  });

  app.get("/api/dev-files/:id", async (req, res) => {
    try {
      const file = await storage.getDevFile(req.params.id);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      res.json(file);
    } catch (error) {
      console.error("Error fetching dev file:", error);
      res.status(500).json({ error: "Failed to fetch dev file" });
    }
  });

  app.post("/api/dev-projects/:projectId/generate", async (req, res) => {
    try {
      const generateSchema = z.object({
        prompt: z.string().min(1),
        filePath: z.string().optional(),
        language: z.string().optional()
      });

      const parseResult = generateSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(", ")
        });
      }

      const { prompt, filePath, language } = parseResult.data;
      const result = await generateCodeForProject(
        req.params.projectId,
        prompt,
        filePath || "src/index.ts",
        language || "typescript"
      );

      if (!result) {
        return res.status(400).json({ error: "Failed to generate code" });
      }

      broadcast("devFile:created", result.file);
      broadcast("devLog:created", result.log);
      res.status(201).json(result);
    } catch (error) {
      console.error("Error generating code:", error);
      res.status(500).json({ error: "Failed to generate code" });
    }
  });

  app.patch("/api/dev-files/:id", async (req, res) => {
    try {
      const file = await storage.updateDevFile(req.params.id, req.body);
      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }
      broadcast("devFile:updated", file);
      res.json(file);
    } catch (error) {
      console.error("Error updating dev file:", error);
      res.status(500).json({ error: "Failed to update dev file" });
    }
  });

  app.delete("/api/dev-files/:id", async (req, res) => {
    try {
      await storage.deleteDevFile(req.params.id);
      broadcast("devFile:deleted", { id: req.params.id });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting dev file:", error);
      res.status(500).json({ error: "Failed to delete dev file" });
    }
  });

  // Development Logs
  app.get("/api/dev-projects/:projectId/logs", async (req, res) => {
    try {
      const logs = await storage.getDevLogs(req.params.projectId);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching dev logs:", error);
      res.status(500).json({ error: "Failed to fetch dev logs" });
    }
  });

  // Retry/restart stalled build
  app.post("/api/dev-projects/:projectId/retry", async (req, res) => {
    try {
      const project = await storage.getDevProject(req.params.projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }

      // Reset project status for retry
      await storage.updateDevProject(project.id, { 
        status: "planning", 
        progress: 0 
      });

      // Start fresh autonomous build
      startAutonomousBuild(project.id).catch((err: Error) => {
        console.error("Error retrying build:", err);
      });

      res.json({ message: "Build restarted", projectId: project.id });
    } catch (error) {
      console.error("Error retrying build:", error);
      res.status(500).json({ error: "Failed to retry build" });
    }
  });

  // Board Room Messages
  app.get("/api/board-room/:companyId/messages", async (req, res) => {
    try {
      const messages = await storage.getBoardRoomMessages(req.params.companyId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching board room messages:", error);
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  app.post("/api/board-room/:companyId/messages", async (req, res) => {
    try {
      const { content } = req.body;
      if (!content || typeof content !== "string") {
        return res.status(400).json({ error: "Message content is required" });
      }

      const companyId = req.params.companyId;
      
      // Create user message
      const userMessage = await storage.createBoardRoomMessage({
        companyId,
        senderType: "user",
        agentId: null,
        content
      });
      broadcast("boardRoom:message", userMessage);

      // Get all agents for this company
      const agents = await storage.getAgentsByCompany(companyId);
      const managementAgents = agents.filter(a => a.role !== "DEVELOPER");
      const developerAgent = agents.find(a => a.role === "DEVELOPER");
      
      if (managementAgents.length === 0) {
        return res.json({ userMessage, agentResponses: [] });
      }

      // Gather comprehensive company context
      const company = await storage.getCompany(companyId);
      const activities = await storage.getActivitiesByCompany(companyId);
      const recentActivities = activities.slice(0, 10);
      const tasks = await storage.getTasksByCompany(companyId);
      const devProjects = await storage.getDevProjectsByCompany(companyId);
      const memories = await storage.getMemoriesByCompany(companyId);
      const recentMemories = memories.slice(0, 5);
      
      // Get recent conversation context (last 10 messages)
      const recentMessages = await storage.getBoardRoomMessages(companyId);
      const contextMessages = recentMessages.slice(-10).map(m => ({
        role: m.senderType === "user" ? "Board Chair" : (agents.find(a => a.id === m.agentId)?.role || "Agent"),
        content: m.content
      }));

      // Build comprehensive company context string
      const companyContext = `
COMPANY OVERVIEW:
- Name: ${company?.name || "Unknown"}
- Industry: ${company?.industry || "Not specified"}
- Description: ${company?.description || "No description"}
- Status: ${company?.status || "active"}

CURRENT TEAM (${agents.length} agents):
${agents.map(a => `- ${a.name} (${a.role}): ${a.status}`).join("\n")}

ACTIVE TASKS (${tasks.length} total):
${tasks.slice(0, 5).map(t => `- [${t.status}] ${t.title} (Priority: ${t.priority})`).join("\n") || "No active tasks"}

DEVELOPMENT PROJECTS (${devProjects.length} total):
${devProjects.map(p => `- ${p.name}: ${p.status} (${p.progress}% complete) - ${p.techStack || "No tech stack"}`).join("\n") || "No development projects"}

RECENT ACTIVITIES:
${recentActivities.map(a => `- ${a.description}`).join("\n") || "No recent activities"}

KEY MEMORIES/DECISIONS:
${recentMemories.map(m => `- ${m.content}`).join("\n") || "No stored memories"}
`;

      // Each agent responds in the board room context
      const agentResponses = [];
      const actionsExecuted: string[] = [];
      
      // Pick 1-3 relevant agents to respond based on context
      const relevantAgents = selectRelevantAgents(content, managementAgents);
      
      for (const agent of relevantAgents) {
        try {
          await storage.updateAgent(agent.id, { status: "processing" });
          
          console.log(`[Board Room] Generating response from ${agent.role} for company ${company?.name}`);
          
          const systemPrompt = `You are ${agent.name}, the ${agent.role} of ${company?.name || "the company"}. You are in a board room meeting with the Board Chair and other executives.

YOUR ROLE: ${agent.systemPrompt || "You are a senior executive providing strategic guidance."}

YOUR EXPERTISE: ${getRoleContext(agent.role)}

COMPANY CONTEXT:
${companyContext}

INSTRUCTIONS:
1. Give substantive, actionable advice based on your role and the company context.
2. Reference specific projects, tasks, or team members when relevant.
3. If the Board Chair requests an action, include an ACTION command at the end.

AVAILABLE ACTIONS (include at END of response if user requests action):
- ACTION:CREATE_PROJECT:{"name":"project name","description":"what to build"}
- ACTION:ADD_AGENT:{"role":"ROLE_NAME","focus":"specialty focus"}
- ACTION:CREATE_TASK:{"title":"task title","description":"details","priority":"high|medium|low"}
- ACTION:START_BUILD:{"projectId":"id","instructions":"what to build"}

Keep responses 3-6 sentences. Be professional and specific.`;

          const userPrompt = contextMessages.length > 0 
            ? `Recent discussion:\n${contextMessages.map(m => `${m.role}: ${m.content}`).join("\n")}\n\nBoard Chair: ${content}\n\nRespond as ${agent.role}.`
            : `Board Chair: ${content}\n\nRespond as ${agent.role} with your expertise and perspective on this matter.`;

          try {
            const response = await openai.chat.completions.create({
              model: "gpt-4o",
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt }
              ],
              max_tokens: 500,
              temperature: 0.7
            });

            console.log(`[Board Room] Response from ${agent.role}:`, response.choices[0]?.message?.content?.substring(0, 100) || "NO CONTENT");
            console.log(`[Board Room] Full response object:`, JSON.stringify(response.choices[0], null, 2));
            
            let agentContent = response.choices[0]?.message?.content;
            if (!agentContent) {
              console.log(`[Board Room] Warning: Empty content from ${agent.role}, using fallback`);
              agentContent = `As the ${agent.role}, I'm reviewing the current situation for ${company?.name}. Based on our company context with ${agents.length} team members and ${tasks.length} active tasks, I recommend we focus on our core strategic priorities and continue building momentum.`;
            }
          
            // Parse and execute any actions from the response
            const actionMatch = agentContent.match(/ACTION:(\w+):(\{.*\})/);
            if (actionMatch) {
              const actionType = actionMatch[1];
              try {
                const actionData = JSON.parse(actionMatch[2]);
                
                // Execute the action
                if (actionType === "CREATE_PROJECT" && developerAgent) {
                  const project = await createDevProject(
                    companyId,
                    developerAgent.id.toString(),
                    actionData.name,
                    actionData.description
                  );
                  actionsExecuted.push(`Created project: ${actionData.name}`);
                  
                  // Log activity
                  await storage.createActivity({
                    companyId,
                    agentId: developerAgent.id,
                    activityType: "project_created",
                    title: `Project created: ${actionData.name}`,
                    description: `${agent.name} initiated new project: ${actionData.name}`,
                    metadata: { projectId: project.id }
                  });
                  broadcast("activity:created", { companyId });
                } else if (actionType === "ADD_AGENT") {
                  const existingRoles = agents.map(a => a.role);
                  if (!existingRoles.includes(actionData.role)) {
                    const newAgent = await createAgentForRole(companyId, actionData.role);
                    actionsExecuted.push(`Added new agent: ${newAgent.name} (${actionData.role})`);
                    broadcast("agent:created", newAgent);
                  } else {
                    actionsExecuted.push(`Agent with role ${actionData.role} already exists`);
                  }
                } else if (actionType === "CREATE_TASK") {
                  const task = await storage.createTask({
                    companyId,
                    agentId: agent.id,
                    title: actionData.title,
                    description: actionData.description || "",
                    priority: actionData.priority || "medium",
                    status: "pending"
                  });
                  actionsExecuted.push(`Created task: ${actionData.title}`);
                  broadcast("task:created", task);
                } else if (actionType === "START_BUILD" && developerAgent) {
                  // Find the project and trigger code generation
                  const projectId = actionData.projectId || devProjects[0]?.id;
                  if (projectId) {
                    generateCodeForProject(projectId.toString(), actionData.instructions || "Continue building");
                    actionsExecuted.push(`Started building on project ${projectId}`);
                  }
                }
                
                // Remove the ACTION line from visible message
                agentContent = agentContent.replace(/ACTION:\w+:\{.*\}/, "").trim();
              } catch (parseError) {
                console.error("Failed to parse action:", parseError);
              }
            }
            
            // Add action confirmation to message if actions were executed
            if (actionsExecuted.length > 0) {
              agentContent += `\n\n[Actions taken: ${actionsExecuted.join(", ")}]`;
            }
            
            const agentMessage = await storage.createBoardRoomMessage({
              companyId,
              senderType: "agent",
              agentId: agent.id,
              content: agentContent
            });
            
            broadcast("boardRoom:message", { ...agentMessage, agentName: agent.name, agentRole: agent.role });
            agentResponses.push(agentMessage);
          } catch (aiError) {
            console.error(`[Board Room] AI Error for ${agent.role}:`, aiError);
            const fallbackContent = `As the ${agent.role}, I'm currently processing this request. Our company ${company?.name} is making progress with ${agents.length} team members. Let me provide a more detailed response shortly.`;
            
            const agentMessage = await storage.createBoardRoomMessage({
              companyId,
              senderType: "agent",
              agentId: agent.id,
              content: fallbackContent
            });
            
            broadcast("boardRoom:message", { ...agentMessage, agentName: agent.name, agentRole: agent.role });
            agentResponses.push(agentMessage);
          }
          
          await storage.updateAgent(agent.id, { status: "idle" });
        } catch (error) {
          console.error(`Error getting response from ${agent.role}:`, error);
          await storage.updateAgent(agent.id, { status: "idle" });
        }
      }

      res.json({ userMessage, agentResponses, actionsExecuted });
    } catch (error) {
      console.error("Error in board room chat:", error);
      res.status(500).json({ error: "Failed to process message" });
    }
  });

  app.delete("/api/board-room/:companyId/messages", async (req, res) => {
    try {
      await storage.clearBoardRoomMessages(req.params.companyId);
      broadcast("boardRoom:cleared", { companyId: req.params.companyId });
      res.status(204).send();
    } catch (error) {
      console.error("Error clearing board room:", error);
      res.status(500).json({ error: "Failed to clear messages" });
    }
  });

  // Setup WebSocket server on /ws path to avoid conflict with Vite HMR
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    clients.add(ws);
    console.log("WebSocket client connected");

    ws.on("close", () => {
      clients.delete(ws);
      console.log("WebSocket client disconnected");
    });

    ws.on("error", (error) => {
      console.error("WebSocket error:", error);
      clients.delete(ws);
    });
  });
}
