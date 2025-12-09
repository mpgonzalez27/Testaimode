import OpenAI from "openai";
import { storage } from "./storage";
import type { Agent, Company, InsertAgent, InsertActivity, InsertMemory, InsertImprovement, InsertMarketingContent, InsertTask, InsertDevProject, InsertDevFile, InsertDevLog, DevProject } from "@shared/schema";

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
Respond with operational efficiency recommendations.`,

  DEVELOPER: `You are the Developer AI agent (like Replit Agent). Your responsibilities include:
- Writing production-quality code for the company's software projects
- Implementing features based on product requirements
- Building web apps, mobile apps, APIs, and scripts
- Following best practices for security, performance, and maintainability
- Creating clean, well-documented code with proper error handling
You can write code in TypeScript, JavaScript, Python, and other languages. Always explain your implementation approach.`
};

const AGENT_NAMES: Record<string, string> = {
  CEO: "Alex Chen (CEO)",
  CFO: "Morgan Park (CFO)",
  CTO: "Jordan Lee (CTO)",
  CMO: "Taylor Reed (CMO)",
  LEGAL: "Casey Martinez (Legal)",
  HR: "Riley Johnson (HR)",
  COO: "Drew Thompson (COO)",
  DEVELOPER: "Sam Replit (Developer)"
};

const AGENT_CAPABILITIES: Record<string, string[]> = {
  CEO: ["strategy", "decision-making", "leadership", "vision", "stakeholder-management"],
  CFO: ["finance", "budgeting", "forecasting", "risk-analysis", "investment"],
  CTO: ["technology", "architecture", "development", "innovation", "infrastructure"],
  CMO: ["marketing", "branding", "growth", "acquisition", "analytics"],
  LEGAL: ["compliance", "contracts", "ip-protection", "regulatory", "risk"],
  HR: ["hiring", "culture", "engagement", "performance", "development"],
  COO: ["operations", "efficiency", "processes", "logistics", "execution"],
  DEVELOPER: ["coding", "web-development", "api-development", "debugging", "software-architecture", "typescript", "javascript", "python"]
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

    // Initiate kickoff workflow - CEO generates clarifying questions
    const ceo = (await storage.getAgents()).find(a => a.companyId === company.id && a.role === "CEO");
    if (ceo) {
      await initiateCompanyKickoff(company.id, ceo.id, businessDescription);
    }

    return {
      message: `Created ${company.name} with ${roles.length} AI agents (${roles.join(", ")}). The CEO is analyzing your request and will have some questions for you shortly.`,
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

export async function initiateCompanyKickoff(
  companyId: string,
  ceoAgentId: string,
  businessDescription: string
): Promise<void> {
  try {
    const company = await storage.getCompany(companyId);
    const ceo = await storage.getAgent(ceoAgentId);
    
    if (!company || !ceo) {
      console.error("Company or CEO not found for kickoff");
      return;
    }

    await storage.updateAgent(ceoAgentId, { status: "processing" });

    const response = await openai.chat.completions.create({
      model: "gpt-5",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a startup CEO analyzing a new company request. Generate 3-5 essential clarifying questions to understand the business better before starting to build.

Focus on questions about:
- Target market and customer segments
- Core value proposition and differentiation
- Revenue model and pricing strategy
- Key features or capabilities needed
- Timeline and priorities

Return JSON: { "questions": [{ "title": "short title", "question": "detailed question", "category": "market|product|revenue|timeline|other", "priority": "high|medium|low" }] }`
        },
        {
          role: "user",
          content: `New company: ${company.name}\nIndustry: ${company.industry}\nDescription: ${company.description}\nOriginal request: ${businessDescription}`
        }
      ],
      max_completion_tokens: 1000
    });

    const content = response.choices[0]?.message?.content || "{}";
    console.log("Kickoff AI response:", content);
    
    let questions: Array<{ title?: string; question?: string; category?: string; priority?: string }> = [];
    try {
      const parsed = JSON.parse(content);
      questions = parsed.questions || [];
    } catch (parseError) {
      console.error("Failed to parse kickoff questions:", parseError);
    }

    // Fallback if AI returns no questions
    if (questions.length === 0) {
      questions = [
        { title: "Target Customers", question: "Who are your ideal customers and what problem are you solving for them?", category: "market", priority: "high" },
        { title: "Revenue Model", question: "How do you plan to make money? What's your pricing strategy?", category: "revenue", priority: "high" },
        { title: "Key Features", question: "What are the 3 most important features or capabilities your product needs?", category: "product", priority: "medium" },
        { title: "Timeline", question: "What's your target launch timeline and what are your immediate priorities?", category: "timeline", priority: "medium" }
      ];
    }

    for (const q of questions) {
      await storage.createTask({
        companyId,
        agentId: ceoAgentId,
        title: q.title || "Clarification needed",
        description: `Help ${ceo.name} understand your vision better by answering this question.`,
        status: "blocked_user",
        priority: q.priority === "high" ? "high" : q.priority === "low" ? "low" : "medium",
        blockedReason: q.question || "Please provide more details about your business needs.",
        source: "agent",
        dueDate: null,
        metadata: {
          kickoff: true,
          category: q.category || "other",
          questionType: "clarification"
        }
      });
    }

    await storage.createActivity({
      companyId,
      agentId: ceoAgentId,
      activityType: "task",
      title: `${ceo.name} needs clarification`,
      description: `Created ${questions.length} questions to understand your business better before starting work.`
    });

    await storage.updateAgent(ceoAgentId, { status: "idle" });
  } catch (error) {
    console.error("Error initiating company kickoff:", error);
    await storage.updateAgent(ceoAgentId, { status: "idle" });
  }
}

export async function processKickoffAnswer(
  taskId: string,
  answer: string
): Promise<void> {
  try {
    const task = await storage.getTask(taskId);
    if (!task || !task.agentId || !task.companyId) {
      console.error("Task not found or missing agent/company");
      return;
    }

    const agent = await storage.getAgent(task.agentId);
    const company = await storage.getCompany(task.companyId);
    
    if (!agent || !company) {
      console.error("Agent or company not found");
      return;
    }

    await storage.createMemory({
      companyId: task.companyId,
      agentId: task.agentId,
      memoryType: "decision",
      key: task.title,
      content: `Question: ${task.description}\nAnswer: ${answer}`,
      tags: ["kickoff", "clarification", (task.metadata as Record<string, unknown>)?.category as string || "general"],
      importance: 8
    });

    await storage.updateTask(taskId, {
      status: "completed",
      blockedReason: null,
      metadata: {
        ...(task.metadata as Record<string, unknown> || {}),
        answer,
        answeredAt: new Date().toISOString()
      }
    });

    await storage.createActivity({
      companyId: task.companyId,
      agentId: task.agentId,
      activityType: "task",
      title: `Answer received: ${task.title}`,
      description: answer.substring(0, 150)
    });

    const allTasks = await storage.getTasks();
    const pendingKickoffTasks = allTasks.filter(t => 
      t.companyId === task.companyId && 
      t.status === "blocked_user" &&
      (t.metadata as Record<string, unknown>)?.kickoff === true
    );

    if (pendingKickoffTasks.length === 0) {
      await startCompanyBuild(task.companyId, task.agentId);
    }
  } catch (error) {
    console.error("Error processing kickoff answer:", error);
  }
}

async function startCompanyBuild(companyId: string, ceoAgentId: string): Promise<void> {
  try {
    const company = await storage.getCompany(companyId);
    const ceo = await storage.getAgent(ceoAgentId);
    
    if (!company || !ceo) return;

    const memories = await storage.getMemoriesByCompany(companyId);
    const kickoffMemories = memories.filter(m => m.tags?.includes("kickoff"));
    const context = kickoffMemories.map(m => m.content).join("\n\n");

    await storage.updateAgent(ceoAgentId, { status: "processing" });

    const response = await openai.chat.completions.create({
      model: "gpt-5",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a startup CEO. Based on the clarification answers, create an initial action plan for building the company.

Return JSON: { "summary": "brief summary of what we learned", "nextSteps": [{ "title": "action title", "description": "what to do", "assignedRole": "CEO|CFO|CTO|CMO|Legal|HR|COO", "priority": "high|medium|low" }] }`
        },
        {
          role: "user",
          content: `Company: ${company.name}\nIndustry: ${company.industry}\n\nClarification answers:\n${context}`
        }
      ],
      max_completion_tokens: 1500
    });

    const content = response.choices[0]?.message?.content || "{}";
    console.log("Action plan AI response:", content);
    
    let plan: { summary?: string; nextSteps?: Array<{ title?: string; description?: string; assignedRole?: string; priority?: string }> } = {};
    try {
      plan = JSON.parse(content);
    } catch (parseError) {
      console.error("Failed to parse action plan:", parseError);
    }

    // Fallback if AI returns no next steps
    if (!plan.nextSteps || plan.nextSteps.length === 0) {
      plan = {
        summary: `Setting up ${company.name} with initial action items based on your vision.`,
        nextSteps: [
          { title: "Define product requirements", description: "Create detailed product specifications based on your target customers and key features", assignedRole: "CTO", priority: "high" },
          { title: "Create financial projections", description: "Build a 12-month financial model including revenue forecasts and expense budgets", assignedRole: "CFO", priority: "high" },
          { title: "Develop go-to-market strategy", description: "Create marketing and sales plan to reach your target customers effectively", assignedRole: "CEO", priority: "medium" },
          { title: "Set up infrastructure", description: "Establish technical infrastructure and development environment for the product", assignedRole: "CTO", priority: "medium" }
        ]
      };
    }

    await storage.createMemory({
      companyId,
      agentId: ceoAgentId,
      memoryType: "decision",
      key: "Initial Action Plan",
      content: JSON.stringify(plan, null, 2),
      tags: ["plan", "kickoff", "strategy"],
      importance: 9
    });

    const agents = await storage.getAgents();
    const companyAgents = agents.filter(a => a.companyId === companyId);

    for (const step of plan.nextSteps || []) {
      const assignedAgent = companyAgents.find(a => a.role === step.assignedRole) || ceo;
      
      await storage.createTask({
        companyId,
        agentId: assignedAgent.id,
        title: step.title || "Untitled task",
        description: step.description,
        status: "pending",
        priority: step.priority === "high" ? "high" : step.priority === "low" ? "low" : "medium",
        blockedReason: null,
        source: "agent",
        dueDate: null,
        metadata: {
          phase: "build",
          fromKickoff: true
        }
      });
    }

    await storage.createActivity({
      companyId,
      agentId: ceoAgentId,
      activityType: "task",
      title: `${ceo.name} created action plan`,
      description: plan.summary || `Created ${(plan.nextSteps || []).length} action items based on your answers.`
    });

    await storage.updateAgent(ceoAgentId, { status: "idle" });
  } catch (error) {
    console.error("Error starting company build:", error);
    await storage.updateAgent(ceoAgentId, { status: "idle" });
  }
}

// Create a new development project - automatically starts autonomous build
export async function createDevProject(
  companyId: string,
  name: string,
  description: string,
  projectType: string = "web_app",
  techStack: string[] = []
): Promise<DevProject> {
  // Find or create developer agent
  const agents = await storage.getAgentsByCompany(companyId);
  let developer = agents.find(a => a.role === "DEVELOPER");
  
  if (!developer) {
    developer = await createAgentForRole(companyId, "DEVELOPER");
  }

  const project = await storage.createDevProject({
    companyId,
    agentId: developer.id,
    name,
    description,
    projectType: projectType || "web_app",
    techStack: techStack.length > 0 ? techStack : [],
    status: "planning",
    progress: 0
  });

  await storage.createDevLog({
    projectId: project.id,
    agentId: developer.id,
    logType: "info",
    title: "Project Created",
    content: `New project "${name}" received. Sam Replit is analyzing requirements and will start building autonomously.`,
    status: "info"
  });

  await storage.createActivity({
    companyId,
    agentId: developer.id,
    activityType: "task",
    title: `Project received: ${name}`,
    description: `Sam Replit is analyzing the project and will start building automatically`
  });

  // Immediately start autonomous build process
  startAutonomousBuild(project.id).catch(err => {
    console.error("Error starting autonomous build:", err);
  });

  return project;
}

// Autonomous build process - Developer agent makes all decisions independently
export async function startAutonomousBuild(projectId: string): Promise<void> {
  const project = await storage.getDevProject(projectId);
  if (!project) return;

  const developer = project.agentId ? await storage.getAgent(project.agentId) : null;
  const company = await storage.getCompany(project.companyId);

  if (!developer || !company) return;

  try {
    await storage.updateAgent(developer.id, { status: "processing" });
    await storage.updateDevProject(projectId, { status: "planning", progress: 5 });

    await storage.createDevLog({
      projectId,
      agentId: developer.id,
      logType: "info",
      title: "Analysis Started",
      content: `Sam Replit is analyzing "${project.name}" to determine the best approach...`,
      status: "info"
    });

    // Step 1: Analyze project and decide on architecture
    const analysisResponse = await openai.chat.completions.create({
      model: "gpt-5",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are Sam Replit, an expert full-stack developer. A client has given you a project to build. You are autonomous and make all technical decisions yourself.

Analyze the project and create a complete development plan. YOU decide:
- The best tech stack for this project
- The file structure and architecture
- Which files to create first
- How to implement the requirements

Be practical and efficient. Use modern, well-supported technologies.

Return JSON: {
  "projectAnalysis": "Your understanding of what the client wants",
  "techStack": ["list", "of", "technologies"],
  "architecture": "Brief description of the architecture approach",
  "files": [
    { "path": "file/path.ts", "purpose": "what this file does", "priority": 1 }
  ],
  "buildPlan": "Step by step what you'll build"
}`
        },
        {
          role: "user",
          content: `Project: ${project.name}
Description: ${project.description || "No description provided - use your best judgment"}
Company: ${company.name} (${company.description || company.industry || "technology company"})
Suggested type: ${project.projectType || "web_app"}
${(project.techStack as string[] || []).length > 0 ? `Client suggested stack: ${(project.techStack as string[]).join(", ")}` : "Client has not specified a tech stack - choose the best one for this project"}`
        }
      ],
      max_completion_tokens: 2000
    });

    const analysisContent = analysisResponse.choices[0]?.message?.content || "{}";
    let analysis: {
      projectAnalysis?: string;
      techStack?: string[];
      architecture?: string;
      files?: Array<{ path: string; purpose: string; priority: number }>;
      buildPlan?: string;
    } = {};
    
    try {
      analysis = JSON.parse(analysisContent);
    } catch (e) {
      console.error("Failed to parse analysis:", e);
      analysis = {
        projectAnalysis: "Building a modern web application",
        techStack: ["typescript", "react", "tailwindcss", "express"],
        architecture: "Client-server architecture with React frontend and Express backend",
        files: [
          { path: "src/App.tsx", purpose: "Main React application component", priority: 1 },
          { path: "src/index.tsx", purpose: "Application entry point", priority: 1 },
          { path: "server/index.ts", purpose: "Express server", priority: 2 }
        ],
        buildPlan: "Start with core frontend, then add backend API"
      };
    }

    // Update project with decided tech stack
    const decidedStack = analysis.techStack || ["typescript", "react"];
    await storage.updateDevProject(projectId, { 
      techStack: decidedStack,
      status: "in_progress",
      progress: 15
    });

    await storage.createDevLog({
      projectId,
      agentId: developer.id,
      logType: "info",
      title: "Architecture Decided",
      content: `Tech Stack: ${decidedStack.join(", ")}\n\nArchitecture: ${analysis.architecture || "Modern web application"}\n\nPlan: ${analysis.buildPlan || "Building core functionality first"}`,
      status: "success"
    });

    await storage.createActivity({
      companyId: project.companyId,
      agentId: developer.id,
      activityType: "task",
      title: `Sam decided on architecture for ${project.name}`,
      description: `Using ${decidedStack.slice(0, 3).join(", ")}${decidedStack.length > 3 ? "..." : ""}`
    });

    // Step 2: Generate files based on priority
    // Fallback if AI returns no files
    let filesToGenerate = (analysis.files || []).sort((a, b) => a.priority - b.priority).slice(0, 5);
    
    if (filesToGenerate.length === 0) {
      console.log("AI returned no files, using default structure");
      filesToGenerate = [
        { path: "src/index.ts", purpose: "Main entry point", priority: 1 },
        { path: "src/app.ts", purpose: "Core application logic", priority: 2 },
        { path: "README.md", purpose: "Project documentation", priority: 3 }
      ];
    }
    
    for (let i = 0; i < filesToGenerate.length; i++) {
      const fileSpec = filesToGenerate[i];
      const progress = 20 + Math.floor((i / filesToGenerate.length) * 60);
      
      await storage.updateDevProject(projectId, { progress });
      
      await storage.createDevLog({
        projectId,
        agentId: developer.id,
        logType: "info",
        title: `Building: ${fileSpec.path}`,
        content: `Creating ${fileSpec.path} - ${fileSpec.purpose}`,
        status: "info"
      });

      // Generate the file
      const fileLanguage = getLanguageFromPath(fileSpec.path);
      
      const codeResponse = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: `You are Sam Replit building "${project.name}" for ${company.name}.

Project: ${analysis.projectAnalysis || project.description}
Tech Stack: ${decidedStack.join(", ")}
Architecture: ${analysis.architecture || "Modern application"}

Generate complete, production-ready code for: ${fileSpec.path}
Purpose: ${fileSpec.purpose}

Requirements:
- Write complete, working code
- Include proper imports
- Add TypeScript types if applicable
- Include error handling
- Follow best practices
- Add brief comments for complex logic

Return ONLY the code, no markdown formatting or explanations.`
          },
          {
            role: "user",
            content: `Generate the complete code for ${fileSpec.path}`
          }
        ],
        max_completion_tokens: 4000
      });

      const codeContent = codeResponse.choices[0]?.message?.content || `// ${fileSpec.path}\n// TODO: Implementation`;
      
      // Clean code content (remove markdown if present)
      const cleanCode = codeContent.replace(/^```\w*\n?/, '').replace(/\n?```$/, '').trim();

      const filename = fileSpec.path.split("/").pop() || "index.ts";
      await storage.createDevFile({
        projectId,
        path: fileSpec.path,
        filename,
        language: fileLanguage,
        content: cleanCode,
        status: "generated"
      });

      await storage.createDevLog({
        projectId,
        agentId: developer.id,
        logType: "code_gen",
        title: `Generated: ${fileSpec.path}`,
        content: `Created ${cleanCode.split("\n").length} lines of ${fileLanguage} code`,
        status: "success"
      });

      await storage.createActivity({
        companyId: project.companyId,
        agentId: developer.id,
        activityType: "task",
        title: `Created ${fileSpec.path}`,
        description: `Generated ${fileLanguage} code for ${project.name}`
      });
    }

    // Step 3: Complete initial build
    await storage.updateDevProject(projectId, { 
      status: "completed",
      progress: 100
    });

    await storage.createDevLog({
      projectId,
      agentId: developer.id,
      logType: "info",
      title: "Build Complete",
      content: `Created ${filesToGenerate.length} files. The project foundation is ready. You can review the code and request additional features or changes.`,
      status: "success"
    });

    await storage.createActivity({
      companyId: project.companyId,
      agentId: developer.id,
      activityType: "task",
      title: `${project.name} build complete`,
      description: `Sam Replit built ${filesToGenerate.length} core files autonomously`
    });

    await storage.updateAgent(developer.id, { status: "idle" });

  } catch (error) {
    console.error("Error in autonomous build:", error);
    
    await storage.createDevLog({
      projectId,
      agentId: developer?.id || null,
      logType: "error",
      title: "Build Error",
      content: `Error during autonomous build: ${error instanceof Error ? error.message : "Unknown error"}`,
      status: "error"
    });

    if (developer) {
      await storage.updateAgent(developer.id, { status: "idle" });
    }
    
    await storage.updateDevProject(projectId, { status: "error" });
  }
}

// Helper to determine language from file path
function getLanguageFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  const langMap: Record<string, string> = {
    'ts': 'typescript',
    'tsx': 'typescript',
    'js': 'javascript',
    'jsx': 'javascript',
    'py': 'python',
    'css': 'css',
    'html': 'html',
    'json': 'json',
    'md': 'markdown',
    'sql': 'sql',
    'sh': 'bash',
    'yml': 'yaml',
    'yaml': 'yaml'
  };
  return langMap[ext || ''] || 'plaintext';
}

// Generate code for a project file
export async function generateCodeForProject(
  projectId: string,
  prompt: string,
  filePath: string = "src/index.ts",
  language: string = "typescript"
): Promise<{ file: InsertDevFile; log: InsertDevLog } | null> {
  const project = await storage.getDevProject(projectId);
  if (!project) return null;

  const developer = project.agentId ? await storage.getAgent(project.agentId) : null;
  const company = await storage.getCompany(project.companyId);

  if (!developer || !company) return null;

  try {
    await storage.updateAgent(developer.id, { status: "processing" });

    // Get existing files for context
    const existingFiles = await storage.getDevFiles(projectId);
    const fileContext = existingFiles.map(f => `File: ${f.path}\n\`\`\`${f.language}\n${f.content}\n\`\`\``).join("\n\n");

    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: `You are Sam Replit, an expert software developer agent. You write clean, production-quality code.
You are building software for ${company.name} (${company.description || "a technology company"}).

Project: ${project.name}
Type: ${project.projectType}
Tech Stack: ${(project.techStack as string[] || []).join(", ")}

${fileContext ? `Existing project files:\n${fileContext}` : "This is a new project with no files yet."}

Generate complete, working code for the requested file. Include:
- Proper imports and exports
- Error handling
- TypeScript types (if applicable)
- Comments explaining complex logic
- Best practices for the language/framework

Return ONLY the code content, no explanations or markdown code blocks.`
        },
        {
          role: "user",
          content: `Create or update file: ${filePath}\n\nRequirements: ${prompt}`
        }
      ],
      max_completion_tokens: 4000
    });

    await storage.updateAgent(developer.id, { status: "idle" });

    const codeContent = response.choices[0]?.message?.content || "// Generated code placeholder";

    // Check if file already exists
    const existingFile = existingFiles.find(f => f.path === filePath);
    
    let file: InsertDevFile;
    if (existingFile) {
      await storage.updateDevFile(existingFile.id, {
        content: codeContent,
        version: (existingFile.version || 1) + 1
      });
      file = { ...existingFile, content: codeContent, version: (existingFile.version || 1) + 1 };
    } else {
      const filename = filePath.split("/").pop() || "index.ts";
      const newFile = await storage.createDevFile({
        projectId,
        path: filePath,
        filename,
        language,
        content: codeContent,
        status: "draft"
      });
      file = newFile;
    }

    const log = await storage.createDevLog({
      projectId,
      agentId: developer.id,
      logType: "code_gen",
      title: `Generated: ${filePath}`,
      content: `Generated ${codeContent.split("\n").length} lines of ${language} code`,
      status: "success"
    });

    // Update project progress
    const totalFiles = existingFiles.length + (existingFile ? 0 : 1);
    const newProgress = Math.min(90, (totalFiles * 15) + 10);
    await storage.updateDevProject(projectId, { 
      status: "in_progress",
      progress: newProgress
    });

    await storage.createActivity({
      companyId: project.companyId,
      agentId: developer.id,
      activityType: "task",
      title: `Code generated: ${filePath}`,
      description: `Developer wrote ${language} code for ${project.name}`
    });

    return { file: file as InsertDevFile, log };
  } catch (error) {
    console.error("Error generating code:", error);
    if (developer) {
      await storage.updateAgent(developer.id, { status: "idle" });
    }
    
    await storage.createDevLog({
      projectId,
      agentId: developer?.id || null,
      logType: "error",
      title: "Code generation failed",
      content: `Error: ${error instanceof Error ? error.message : "Unknown error"}`,
      status: "error"
    });
    
    return null;
  }
}
