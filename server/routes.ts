import type { Express } from "express";
import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { Client } from "@replit/object-storage";
import multer from "multer";
import { storage } from "./storage";
import { processCommand, createAgentForRole, agentCommunicate, generateImprovement, processMessageQueue, initiateAgentCollaboration, generateMarketingContent, generateFinancialRecord } from "./aiAgents";
import { insertCompanySchema, insertAgentSchema, insertMemorySchema, insertImprovementSchema, insertMarketingContentSchema, insertFinancialTransactionSchema } from "@shared/schema";
import { z } from "zod";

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

function broadcast(type: string, data: unknown) {
  const message = JSON.stringify({ type, data });
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<void> {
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
      const { receiverId, message, messageType } = req.body;
      const response = await agentCommunicate(req.params.id, receiverId, message, messageType);
      broadcast("agent:communication", { senderId: req.params.id, receiverId, message });
      broadcast("activity:new", {});
      res.json(response);
    } catch (error) {
      console.error("Error in agent communication:", error);
      res.status(500).json({ error: "Failed to communicate" });
    }
  });

  // Agent collaboration - initiate multi-agent task
  app.post("/api/companies/:id/collaborate", async (req, res) => {
    try {
      const { taskDescription, initiatorRole } = req.body;
      if (!taskDescription) {
        return res.status(400).json({ error: "Task description is required" });
      }

      const result = await initiateAgentCollaboration(req.params.id, taskDescription, initiatorRole);
      broadcast("activity:new", {});
      res.json(result);
    } catch (error: any) {
      console.error("Error in agent collaboration:", error);
      res.status(500).json({ error: error.message || "Failed to initiate collaboration" });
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
      const { command } = req.body;
      if (!command) {
        return res.status(400).json({ error: "Command is required" });
      }

      // Create command record
      const commandRecord = await storage.createBoardCommand({
        command,
        status: "processing"
      });

      broadcast("command:created", commandRecord);

      try {
        // Process the command
        const result = await processCommand(command);

        // Update command status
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
      } catch (error: any) {
        await storage.updateBoardCommand(commandRecord.id, {
          status: "failed",
          result: error.message
        });

        broadcast("command:failed", { id: commandRecord.id, error: error.message });
        throw error;
      }
    } catch (error: any) {
      console.error("Error processing command:", error);
      res.status(500).json({ error: error.message || "Failed to process command" });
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
