import type { Express } from "express";
import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { processCommand, createAgentForRole, agentCommunicate, generateImprovement } from "./aiAgents";
import { insertCompanySchema, insertAgentSchema, insertMemorySchema, insertImprovementSchema } from "@shared/schema";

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
      res.json(response);
    } catch (error) {
      console.error("Error in agent communication:", error);
      res.status(500).json({ error: "Failed to communicate" });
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

  // Generate improvement from agent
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
