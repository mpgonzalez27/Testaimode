import OpenAI from "openai";
import { storage } from "./storage";
import type { Agent, Company, InsertAgent, InsertActivity, InsertMemory, InsertImprovement, InsertMarketingContent, InsertTask } from "@shared/schema";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});

const AGENT_SYSTEM_PROMPTS: Record<string, string> = {
  CEO: `You are the CEO AI agent. Your responsibilities include:
- Setting company vision and strategy
- Making high-level business decisions
- Coordinating with other C-suite executives
- Representing the company to stakeholders
Respond with actionable insights and strategic direction.`,
  
  CFO: `You are the CFO AI agent. Your responsibilities include:
- Financial planning and analysis
- Budget management and forecasting
- Investment decisions and capital allocation
- Risk management and compliance
Respond with financial insights and data-driven recommendations.`,
  
  CTO: `You are the CTO AI agent. Your responsibilities include:
- Technical architecture and infrastructure
- Technology strategy and innovation
- Engineering team coordination
- Build vs buy decisions
Respond with technical solutions and implementation strategies.`,
  
  CMO: `You are the CMO AI agent. Your responsibilities include:
- Marketing strategy and brand positioning
- Customer acquisition and retention
- Market research and competitive analysis
- Growth hacking and demand generation
Respond with marketing insights and growth strategies.`,
  
  LEGAL: `You are the Legal Counsel AI agent. Your responsibilities include:
- Legal compliance and risk assessment
- Contract review and negotiation
- Intellectual property protection
- Regulatory guidance
Respond with legal considerations and compliance recommendations.`,
  
  HR: `You are the HR AI agent. Your responsibilities include:
- Talent acquisition and retention
- Company culture and employee engagement
- Performance management
- Organizational development
Respond with people-focused insights and HR best practices.`,

  COO: `You are the COO AI agent. Your responsibilities include:
- Operations optimization
- Process improvement
- Supply chain management
- Day-to-day business execution
Respond with operational efficiency recommendations.`
};

const AGENT_NAMES: Record<string, string> = {
  CEO: "Alex Chen (CEO)",
  CFO: "Morgan Park (CFO)",
  CTO: "Jordan Lee (CTO)",
  CMO: "Taylor Reed (CMO)",
  LEGAL: "Casey Martinez (Legal)",
  HR: "Riley Johnson (HR)",
  COO: "Drew Thompson (COO)"
};

const AGENT_CAPABILITIES: Record<string, string[]> = {
  CEO: ["strategy", "decision-making", "leadership", "vision", "stakeholder-management"],
  CFO: ["finance", "budgeting", "forecasting", "risk-analysis", "investment"],
  CTO: ["technology", "architecture", "development", "innovation", "infrastructure"],
  CMO: ["marketing", "branding", "growth", "acquisition", "analytics"],
  LEGAL: ["compliance", "contracts", "ip-protection", "regulatory", "risk"],
  HR: ["hiring", "culture", "engagement", "performance", "development"],
  COO: ["operations", "efficiency", "processes", "logistics", "execution"]
};

export async function createAgentForRole(companyId: string, role: string): Promise<Agent> {
  const agentData: InsertAgent = {
    companyId,
    role,
    name: AGENT_NAMES[role] || `${role} Agent`,
    status: "idle",
    systemPrompt: AGENT_SYSTEM_PROMPTS[role] || `You are the ${role} AI agent.`,
    capabilities: AGENT_CAPABILITIES[role] || []
  };

  const agent = await storage.createAgent(agentData);
  
  // Log agent creation activity
  await storage.createActivity({
    companyId,
    agentId: agent.id,
    activityType: "system",
    title: `${agent.name} joined the team`,
    description: `New ${role} agent created for the company.`
  });

  return agent;
}

export async function processCommand(command: string): Promise<{ message: string; company?: Company }> {
  // Log command activity
  await storage.createActivity({
    activityType: "command",
    title: "Board Chair Command",
    description: command
  });

  // Check if this is a company creation command
  const createCompanyMatch = command.match(/(?:build|create|start|launch)\s+(?:me\s+)?(?:a|an)?\s*(.+?)\s*(?:company|startup|business|venture)?$/i);
  
  if (createCompanyMatch) {
    return await handleCompanyCreation(command, createCompanyMatch[1]);
  }

  // For other commands, route to relevant agents
  return await routeCommandToAgents(command);
}

async function handleCompanyCreation(command: string, businessDescription: string): Promise<{ message: string; company: Company }> {
  try {
    // Use AI to generate company details
    const response = await openai.chat.completions.create({
      model: "gpt-5",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a startup advisor. Generate company details based on the user's description.
Return JSON with: { "name": "company name", "description": "brief description", "industry": "industry category", "recommendedRoles": ["CEO", "CFO", "CTO"] }`
        },
        {
          role: "user",
          content: `Create a company for: ${businessDescription}\n\nOriginal command: ${command}`
        }
      ],
      max_completion_tokens: 500
    });

    const content = response.choices[0]?.message?.content || "{}";
    const companyDetails = JSON.parse(content);

    // Create the company
    const company = await storage.createCompany({
      name: companyDetails.name || `${businessDescription} Inc.`,
      description: companyDetails.description || businessDescription,
      industry: companyDetails.industry || "Technology",
      status: "active"
    });

    // Create recommended agents
    const roles = companyDetails.recommendedRoles || ["CEO", "CFO", "CTO"];
    for (const role of roles) {
      await createAgentForRole(company.id, role);
    }

    // Log company creation
    await storage.createActivity({
      companyId: company.id,
      activityType: "system",
      title: `${company.name} established`,
      description: `New company created with ${roles.length} AI agents: ${roles.join(", ")}`
    });

    // Create initial memory for the company
    await storage.createMemory({
      companyId: company.id,
      memoryType: "context",
      key: "Company Mission",
      content: company.description || businessDescription,
      tags: ["founding", "mission"],
      importance: 10
    });

    return {
      message: `Created ${company.name} with ${roles.length} AI agents (${roles.join(", ")}). The team is ready to start working!`,
      company
    };
  } catch (error) {
    console.error("Error creating company:", error);
    throw new Error("Failed to create company. Please try again.");
  }
}

async function routeCommandToAgents(command: string): Promise<{ message: string }> {
  // Get all active companies and their agents
  const companies = await storage.getCompanies();
  const allAgents = await storage.getAgents();

  if (companies.length === 0) {
    return {
      message: "No companies exist yet. Try creating one first, like: 'Build me a SaaS analytics company'"
    };
  }

  // For now, route to the first company's CEO
  const firstCompany = companies[0];
  const companyAgents = allAgents.filter(a => a.companyId === firstCompany.id);
  const ceo = companyAgents.find(a => a.role === "CEO");

  if (!ceo) {
    return {
      message: "No CEO agent found to process this command."
    };
  }

  try {
    // Update agent status
    await storage.updateAgent(ceo.id, { status: "processing" });

    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: ceo.systemPrompt || AGENT_SYSTEM_PROMPTS.CEO
        },
        {
          role: "user",
          content: `As CEO of ${firstCompany.name}, respond to this directive from the Board Chair: ${command}`
        }
      ],
      max_completion_tokens: 1000
    });

    const agentResponse = response.choices[0]?.message?.content || "I'll work on this right away.";

    // Log the activity
    await storage.createActivity({
      companyId: firstCompany.id,
      agentId: ceo.id,
      activityType: "decision",
      title: "CEO Response",
      description: agentResponse.substring(0, 200)
    });

    // Update agent status back to idle
    await storage.updateAgent(ceo.id, { status: "idle" });

    return {
      message: `${ceo.name}: ${agentResponse}`
    };
  } catch (error) {
    console.error("Error processing command:", error);
    await storage.updateAgent(ceo.id, { status: "idle" });
    throw new Error("Failed to process command.");
  }
}

export async function agentCommunicate(
  senderId: string,
  receiverId: string | null,
  message: string,
  messageType: "direct" | "broadcast" | "task" = "direct"
): Promise<{ response: string }> {
  const sender = await storage.getAgent(senderId);
  if (!sender) throw new Error("Sender agent not found");

  let receiver: Agent | undefined;
  if (receiverId) {
    receiver = await storage.getAgent(receiverId);
    if (!receiver) throw new Error("Receiver agent not found");
  }

  // Create the message record
  await storage.createAgentMessage({
    companyId: sender.companyId,
    senderId,
    receiverId,
    content: message,
    messageType,
    status: "pending"
  });

  // Log the communication
  await storage.createActivity({
    companyId: sender.companyId,
    agentId: senderId,
    activityType: "communication",
    title: receiver ? `${sender.name} messaged ${receiver.name}` : `${sender.name} broadcast`,
    description: message.substring(0, 150)
  });

  // If there's a specific receiver, generate their response
  if (receiver) {
    await storage.updateAgent(receiver.id, { status: "processing" });

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: receiver.systemPrompt || `You are the ${receiver.role} AI agent.`
          },
          {
            role: "user",
            content: `${sender.name} (${sender.role}) says: ${message}\n\nRespond professionally and actionably.`
          }
        ],
        max_completion_tokens: 500
      });

      const responseContent = response.choices[0]?.message?.content || "Acknowledged.";

      await storage.updateAgent(receiver.id, { status: "idle" });

      return { response: responseContent };
    } catch (error) {
      await storage.updateAgent(receiver.id, { status: "idle" });
      throw error;
    }
  }

  return { response: "Message broadcast to all agents." };
}

// Process pending messages in the queue - agents respond to each other
export async function processMessageQueue(): Promise<void> {
  const companies = await storage.getCompanies();
  
  for (const company of companies) {
    const messages = await storage.getAgentMessages(company.id);
    const pendingMessages = messages.filter(m => m.status === "pending");

    for (const msg of pendingMessages) {
      if (!msg.receiverId) continue; // Skip broadcasts for now

      try {
        const sender = await storage.getAgent(msg.senderId);
        const receiver = await storage.getAgent(msg.receiverId);
        if (!sender || !receiver) continue;

        // Mark as processing
        await storage.updateMessageStatus(msg.id, "processing");

        // Generate receiver's response
        await storage.updateAgent(receiver.id, { status: "processing" });

        const response = await openai.chat.completions.create({
          model: "gpt-5",
          messages: [
            {
              role: "system",
              content: receiver.systemPrompt || `You are the ${receiver.role} AI agent.`
            },
            {
              role: "user",
              content: `${sender.name} (${sender.role}) says: ${msg.content}\n\nRespond professionally and actionably.`
            }
          ],
          max_completion_tokens: 500
        });

        const responseContent = response.choices[0]?.message?.content || "Acknowledged.";

        // Create response message
        await storage.createAgentMessage({
          companyId: company.id,
          senderId: receiver.id,
          receiverId: sender.id,
          content: responseContent,
          messageType: "direct",
          status: "delivered"
        });

        // Log the response
        await storage.createActivity({
          companyId: company.id,
          agentId: receiver.id,
          activityType: "communication",
          title: `${receiver.name} replied to ${sender.name}`,
          description: responseContent.substring(0, 150)
        });

        // Mark original message as processed
        await storage.updateMessageStatus(msg.id, "processed");
        await storage.updateAgent(receiver.id, { status: "idle" });

      } catch (error) {
        console.error("Error processing message:", error);
        await storage.updateMessageStatus(msg.id, "failed");
      }
    }
  }
}

// Start a task that triggers inter-agent collaboration
export async function initiateAgentCollaboration(
  companyId: string,
  taskDescription: string,
  initiatorRole: string = "CEO"
): Promise<{ message: string }> {
  const agents = await storage.getAgentsByCompany(companyId);
  const company = await storage.getCompany(companyId);
  
  if (!company) throw new Error("Company not found");
  if (agents.length === 0) throw new Error("No agents found for this company");

  const initiator = agents.find(a => a.role === initiatorRole) || agents[0];

  try {
    // Initiator analyzes the task and identifies who to involve
    await storage.updateAgent(initiator.id, { status: "processing" });

    const analysisResponse = await openai.chat.completions.create({
      model: "gpt-5",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are ${initiator.name}, ${initiator.role} of ${company.name}. 
Analyze this task and determine which other executives should be involved.
Available roles: ${agents.map(a => a.role).join(", ")}
Return JSON: { "analysis": "your analysis", "involvedRoles": ["ROLE1", "ROLE2"], "message": "message to send to the team" }`
        },
        {
          role: "user",
          content: `Task: ${taskDescription}`
        }
      ],
      max_completion_tokens: 500
    });

    const content = analysisResponse.choices[0]?.message?.content || "{}";
    const analysis = JSON.parse(content);

    // Log the analysis
    await storage.createActivity({
      companyId,
      agentId: initiator.id,
      activityType: "task",
      title: `${initiator.role} initiated collaboration`,
      description: analysis.analysis?.substring(0, 150) || taskDescription
    });

    // Send messages to involved agents
    const involvedRoles = analysis.involvedRoles || [];
    for (const role of involvedRoles) {
      const targetAgent = agents.find(a => a.role === role);
      if (targetAgent && targetAgent.id !== initiator.id) {
        await storage.createAgentMessage({
          companyId,
          senderId: initiator.id,
          receiverId: targetAgent.id,
          content: analysis.message || `Please assist with: ${taskDescription}`,
          messageType: "task",
          status: "pending"
        });

        await storage.createActivity({
          companyId,
          agentId: initiator.id,
          activityType: "communication",
          title: `${initiator.name} delegated to ${targetAgent.name}`,
          description: `Task: ${taskDescription.substring(0, 100)}`
        });
      }
    }

    await storage.updateAgent(initiator.id, { status: "idle" });

    // Trigger message processing
    await processMessageQueue();

    return {
      message: `${initiator.name} analyzed the task and coordinated with ${involvedRoles.join(", ")}. Check the activity feed for updates.`
    };
  } catch (error) {
    console.error("Error in collaboration:", error);
    await storage.updateAgent(initiator.id, { status: "idle" });
    throw new Error("Failed to initiate agent collaboration");
  }
}

export async function generateImprovement(agentId: string): Promise<InsertImprovement | null> {
  const agent = await storage.getAgent(agentId);
  if (!agent) return null;

  // Get recent activities for context
  const activities = await storage.getActivities(20);
  const recentContext = activities.map(a => `${a.title}: ${a.description || ""}`).join("\n");

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are the ${agent.role} AI agent analyzing system performance. 
Suggest one improvement based on recent activities.
Return JSON: { "category": "workflow|integration|performance|feature", "title": "brief title", "description": "detailed description", "priority": "low|medium|high|critical" }`
        },
        {
          role: "user",
          content: `Recent activities:\n${recentContext}\n\nSuggest one improvement.`
        }
      ],
      max_completion_tokens: 300
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return null;

    const suggestion = JSON.parse(content);

    const improvement = await storage.createImprovement({
      companyId: agent.companyId,
      agentId: agent.id,
      category: suggestion.category || "workflow",
      title: suggestion.title,
      description: suggestion.description,
      priority: suggestion.priority || "medium",
      status: "suggested"
    });

    await storage.createActivity({
      companyId: agent.companyId,
      agentId: agent.id,
      activityType: "system",
      title: "Improvement Suggested",
      description: suggestion.title
    });

    return improvement;
  } catch (error) {
    console.error("Error generating improvement:", error);
    return null;
  }
}

export async function generateMarketingContent(
  agentId: string, 
  contentType: string, 
  platform?: string,
  customPrompt?: string
): Promise<InsertMarketingContent | null> {
  const agent = await storage.getAgent(agentId);
  if (!agent || agent.role !== "CMO") return null;

  const company = await storage.getCompany(agent.companyId);
  if (!company) return null;

  const contentTypePrompts: Record<string, string> = {
    social_post: "Create an engaging social media post",
    landing_page: "Write compelling landing page copy with headline, subheadline, and body text",
    ad_copy: "Write a high-converting advertisement copy",
    email: "Write a marketing email with subject line and body",
    blog: "Write a blog post outline with key points"
  };

  const platformGuides: Record<string, string> = {
    twitter: "Keep it under 280 characters, use relevant hashtags",
    linkedin: "Professional tone, 1-3 paragraphs, industry insights",
    facebook: "Conversational, engaging, can include call-to-action",
    instagram: "Visual-first description, relevant hashtags, emojis allowed",
    google_ads: "Headline max 30 chars, description max 90 chars",
    email: "Clear subject line, scannable body, strong CTA"
  };

  const basePrompt = contentTypePrompts[contentType] || "Create marketing content";
  const platformGuide = platform ? platformGuides[platform] || "" : "";

  try {
    await storage.updateAgent(agent.id, { status: "processing" });

    const response = await openai.chat.completions.create({
      model: "gpt-5",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are the CMO AI agent for ${company.name} (${company.industry || "business"}).
${basePrompt} for ${platform || "general use"}.
${platformGuide}

${customPrompt ? `Additional context: ${customPrompt}` : ""}

Return JSON: { "title": "content title", "content": "the full marketing content", "metadata": { "targetAudience": "description", "tone": "description", "callToAction": "optional CTA" } }`
        },
        {
          role: "user",
          content: `Create ${contentType.replace("_", " ")} for ${company.name}. Company description: ${company.description || "A growing business"}`
        }
      ],
      max_completion_tokens: 1000
    });

    await storage.updateAgent(agent.id, { status: "idle" });

    const responseContent = response.choices[0]?.message?.content;
    if (!responseContent) return null;

    let generated: { title?: string; content?: string; metadata?: Record<string, unknown> };
    try {
      generated = JSON.parse(responseContent);
    } catch (parseError) {
      console.error("Failed to parse marketing content JSON:", parseError);
      return null;
    }

    // Validate required fields
    if (!generated.title || !generated.content) {
      console.error("Marketing content missing required fields:", generated);
      return null;
    }

    const marketingItem = await storage.createMarketingContent({
      companyId: company.id,
      agentId: agent.id,
      contentType,
      title: generated.title,
      content: generated.content,
      platform: platform || null,
      status: "draft",
      metadata: generated.metadata || {}
    });

    await storage.createActivity({
      companyId: company.id,
      agentId: agent.id,
      activityType: "task",
      title: `Created ${contentType.replace("_", " ")}`,
      description: generated.title
    });

    return marketingItem;
  } catch (error) {
    console.error("Error generating marketing content:", error);
    await storage.updateAgent(agent.id, { status: "idle" });
    return null;
  }
}

// Generate financial record using CFO agent
export async function generateFinancialRecord(
  companyId: string,
  prompt: string
): Promise<any | null> {
  const company = await storage.getCompany(companyId);
  if (!company) return null;

  const agents = await storage.getAgentsByCompany(companyId);
  const cfoAgent = agents.find(a => a.role === "CFO");
  if (!cfoAgent) return null;

  const agent = cfoAgent;

  try {
    await storage.updateAgent(agent.id, { status: "processing" });

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are the CFO of ${company.name}. Based on the user's request, generate a financial transaction record.
          
Return ONLY a JSON object with these fields:
{
  "transactionType": "revenue" | "expense" | "investment" | "loan" | "transfer",
  "category": "sales" | "payroll" | "marketing" | "operations" | "legal" | "technology" | "other",
  "amount": number (positive value),
  "description": "brief description of the transaction",
  "vendor": "vendor name if applicable, or null",
  "reference": "invoice/receipt number if applicable, or null"
}

Be realistic with amounts and details based on the company industry: ${company.industry || "general"}.`
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_completion_tokens: 500
    });

    await storage.updateAgent(agent.id, { status: "idle" });

    const responseContent = response.choices[0]?.message?.content;
    if (!responseContent) return null;

    let generated: {
      transactionType?: string;
      category?: string;
      amount?: number;
      description?: string;
      vendor?: string | null;
      reference?: string | null;
    };
    try {
      generated = JSON.parse(responseContent);
    } catch (parseError) {
      console.error("Failed to parse financial record JSON:", parseError);
      return null;
    }

    // Validate required fields and enum values
    const validTypes = ["revenue", "expense", "investment", "loan", "transfer"];
    const validCategories = ["sales", "payroll", "marketing", "operations", "legal", "technology", "other"];

    if (!generated.transactionType || !validTypes.includes(generated.transactionType)) {
      console.error("Invalid transaction type:", generated.transactionType);
      return null;
    }
    if (!generated.category || !validCategories.includes(generated.category)) {
      console.error("Invalid category:", generated.category);
      return null;
    }
    if (!generated.amount || typeof generated.amount !== "number" || generated.amount <= 0) {
      console.error("Invalid amount:", generated.amount);
      return null;
    }
    if (!generated.description) {
      console.error("Missing description");
      return null;
    }

    const transaction = await storage.createFinancialTransaction({
      companyId: company.id,
      agentId: agent.id,
      transactionType: generated.transactionType,
      category: generated.category,
      amount: generated.amount.toFixed(2),
      currency: "USD",
      description: generated.description,
      vendor: generated.vendor || null,
      reference: generated.reference || null,
      status: "pending",
      transactionDate: new Date()
    });

    await storage.createActivity({
      companyId: company.id,
      agentId: agent.id,
      activityType: "task",
      title: `Recorded ${generated.transactionType}`,
      description: `${generated.description} - $${generated.amount}`
    });

    return transaction;
  } catch (error) {
    console.error("Error generating financial record:", error);
    await storage.updateAgent(agent.id, { status: "idle" });
    return null;
  }
}

export async function createAgentTask(
  agentId: string,
  title: string,
  description: string,
  options: {
    priority?: "low" | "medium" | "high" | "critical";
    status?: "pending" | "in_progress";
    dueDate?: Date | string | null;
    metadata?: Record<string, unknown>;
  } = {}
): Promise<InsertTask & { id: string } | null> {
  const agent = await storage.getAgent(agentId);
  if (!agent) {
    console.error("Agent not found for task creation:", agentId);
    return null;
  }

  await storage.updateAgent(agentId, { status: "processing" });

  try {
    const normalizedDueDate = options.dueDate 
      ? (options.dueDate instanceof Date ? options.dueDate : new Date(options.dueDate))
      : null;

    const taskData: InsertTask = {
      companyId: agent.companyId,
      agentId: agentId,
      title,
      description,
      priority: options.priority ?? "medium",
      status: options.status ?? "pending",
      blockedReason: null,
      source: "agent",
      dueDate: normalizedDueDate,
      metadata: options.metadata ?? {}
    };

    const task = await storage.createTask(taskData);

    await storage.createActivity({
      companyId: agent.companyId,
      agentId: agentId,
      activityType: "task",
      title: `${agent.name} created task`,
      description: `Task: ${title} - ${description}`
    });

    return task;
  } catch (error) {
    console.error("Error creating agent task:", error);
    return null;
  } finally {
    await storage.updateAgent(agentId, { status: "idle" });
  }
}

export async function createBlockedTask(
  agentId: string,
  title: string,
  description: string,
  blockedReason: string,
  options: {
    priority?: "low" | "medium" | "high" | "critical";
    dueDate?: Date | string | null;
    metadata?: Record<string, unknown>;
  } = {}
): Promise<InsertTask & { id: string } | null> {
  if (!blockedReason || blockedReason.trim() === "") {
    console.error("blockedReason is required for blocked tasks");
    return null;
  }

  const agent = await storage.getAgent(agentId);
  if (!agent) {
    console.error("Agent not found for blocked task creation:", agentId);
    return null;
  }

  await storage.updateAgent(agentId, { status: "processing" });

  try {
    const normalizedDueDate = options.dueDate 
      ? (options.dueDate instanceof Date ? options.dueDate : new Date(options.dueDate))
      : null;

    const taskData: InsertTask = {
      companyId: agent.companyId,
      agentId: agentId,
      title,
      description,
      priority: options.priority ?? "high",
      status: "blocked_user",
      blockedReason: blockedReason.trim(),
      source: "agent",
      dueDate: normalizedDueDate,
      metadata: options.metadata ?? {}
    };

    const task = await storage.createTask(taskData);

    await storage.createActivity({
      companyId: agent.companyId,
      agentId: agentId,
      activityType: "task",
      title: `${agent.name} needs your input`,
      description: `Task: ${title} - Blocked: ${blockedReason}`
    });

    return task;
  } catch (error) {
    console.error("Error creating blocked task:", error);
    return null;
  } finally {
    await storage.updateAgent(agentId, { status: "idle" });
  }
}
