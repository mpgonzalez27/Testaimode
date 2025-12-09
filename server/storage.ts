import { 
  companies, agents, agentMessages, activities, memories, improvements, boardCommands, users, files, marketingContent, financialTransactions, calendarEvents, agentMetrics, knowledgeBase, tasks, devProjects, devFiles, devLogs, boardRoomMessages,
  type Company, type InsertCompany,
  type Agent, type InsertAgent,
  type AgentMessage, type InsertAgentMessage,
  type Activity, type InsertActivity,
  type Memory, type InsertMemory,
  type Improvement, type InsertImprovement,
  type BoardCommand, type InsertBoardCommand,
  type User, type InsertUser,
  type File, type InsertFile,
  type MarketingContent, type InsertMarketingContent,
  type FinancialTransaction, type InsertFinancialTransaction,
  type CalendarEvent, type InsertCalendarEvent,
  type AgentMetric, type InsertAgentMetric,
  type KnowledgeEntry, type InsertKnowledgeEntry,
  type Task, type InsertTask,
  type DevProject, type InsertDevProject,
  type DevFile, type InsertDevFile,
  type DevLog, type InsertDevLog,
  type BoardRoomMessage, type InsertBoardRoomMessage
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, inArray } from "drizzle-orm";

export interface IStorage {
  // Companies
  getCompanies(): Promise<Company[]>;
  getCompany(id: string): Promise<Company | undefined>;
  createCompany(data: InsertCompany): Promise<Company>;
  updateCompany(id: string, data: Partial<InsertCompany>): Promise<Company | undefined>;
  deleteCompany(id: string): Promise<void>;

  // Agents
  getAgents(): Promise<Agent[]>;
  getAgentsByCompany(companyId: string): Promise<Agent[]>;
  getAgent(id: string): Promise<Agent | undefined>;
  createAgent(data: InsertAgent): Promise<Agent>;
  updateAgent(id: string, data: Partial<InsertAgent>): Promise<Agent | undefined>;
  deleteAgent(id: string): Promise<void>;

  // Agent Messages
  getAgentMessages(companyId: string): Promise<AgentMessage[]>;
  createAgentMessage(data: InsertAgentMessage): Promise<AgentMessage>;
  updateMessageStatus(id: string, status: string): Promise<void>;

  // Activities
  getActivities(limit?: number): Promise<Activity[]>;
  getActivitiesByCompany(companyId: string): Promise<Activity[]>;
  createActivity(data: InsertActivity): Promise<Activity>;

  // Memories
  getMemories(): Promise<Memory[]>;
  getMemoriesByAgent(agentId: string): Promise<Memory[]>;
  getMemoriesByCompany(companyId: string): Promise<Memory[]>;
  createMemory(data: InsertMemory): Promise<Memory>;
  updateMemory(id: string, data: Partial<InsertMemory>): Promise<Memory | undefined>;
  deleteMemory(id: string): Promise<void>;

  // Improvements
  getImprovements(): Promise<Improvement[]>;
  createImprovement(data: InsertImprovement): Promise<Improvement>;
  updateImprovement(id: string, data: Partial<InsertImprovement>): Promise<Improvement | undefined>;

  // Board Commands
  getBoardCommands(limit?: number): Promise<BoardCommand[]>;
  createBoardCommand(data: InsertBoardCommand): Promise<BoardCommand>;
  updateBoardCommand(id: string, data: Partial<BoardCommand>): Promise<BoardCommand | undefined>;

  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(data: InsertUser): Promise<User>;

  // Files
  getFiles(): Promise<File[]>;
  getFilesByCompany(companyId: string): Promise<File[]>;
  getFile(id: string): Promise<File | undefined>;
  createFile(data: InsertFile): Promise<File>;
  deleteFile(id: string): Promise<void>;

  // Marketing Content
  getMarketingContent(): Promise<MarketingContent[]>;
  getMarketingContentByCompany(companyId: string): Promise<MarketingContent[]>;
  getMarketingContentItem(id: string): Promise<MarketingContent | undefined>;
  createMarketingContent(data: InsertMarketingContent): Promise<MarketingContent>;
  updateMarketingContent(id: string, data: Partial<InsertMarketingContent>): Promise<MarketingContent | undefined>;
  deleteMarketingContent(id: string): Promise<void>;

  // Financial Transactions
  getFinancialTransactions(): Promise<FinancialTransaction[]>;
  getFinancialTransactionsByCompany(companyId: string): Promise<FinancialTransaction[]>;
  getFinancialTransaction(id: string): Promise<FinancialTransaction | undefined>;
  createFinancialTransaction(data: InsertFinancialTransaction): Promise<FinancialTransaction>;
  updateFinancialTransaction(id: string, data: Partial<InsertFinancialTransaction>): Promise<FinancialTransaction | undefined>;
  deleteFinancialTransaction(id: string): Promise<void>;

  // Calendar Events
  getCalendarEvents(): Promise<CalendarEvent[]>;
  getCalendarEventsByCompany(companyId: string): Promise<CalendarEvent[]>;
  getCalendarEvent(id: string): Promise<CalendarEvent | undefined>;
  createCalendarEvent(data: InsertCalendarEvent): Promise<CalendarEvent>;
  updateCalendarEvent(id: string, data: Partial<InsertCalendarEvent>): Promise<CalendarEvent | undefined>;
  deleteCalendarEvent(id: string): Promise<void>;

  // Agent Metrics
  getAgentMetrics(): Promise<AgentMetric[]>;
  getAgentMetricsByAgent(agentId: string): Promise<AgentMetric[]>;
  createAgentMetric(data: InsertAgentMetric): Promise<AgentMetric>;

  // Knowledge Base
  getKnowledgeEntries(): Promise<KnowledgeEntry[]>;
  getSharedKnowledge(): Promise<KnowledgeEntry[]>;
  getKnowledgeByCompany(companyId: string): Promise<KnowledgeEntry[]>;
  getKnowledgeEntry(id: string): Promise<KnowledgeEntry | undefined>;
  createKnowledgeEntry(data: InsertKnowledgeEntry): Promise<KnowledgeEntry>;
  updateKnowledgeEntry(id: string, data: Partial<InsertKnowledgeEntry>): Promise<KnowledgeEntry | undefined>;
  deleteKnowledgeEntry(id: string): Promise<void>;

  // Tasks
  getTasks(): Promise<Task[]>;
  getTasksByStatus(status: string): Promise<Task[]>;
  getTasksByCompany(companyId: string): Promise<Task[]>;
  getOutstandingTasks(): Promise<Task[]>;
  getBlockedTasks(): Promise<Task[]>;
  getCompletedTasks(limit?: number): Promise<Task[]>;
  getTask(id: string): Promise<Task | undefined>;
  createTask(data: InsertTask): Promise<Task>;
  updateTask(id: string, data: Partial<InsertTask>): Promise<Task | undefined>;
  deleteTask(id: string): Promise<void>;

  // Development Projects
  getDevProjects(): Promise<DevProject[]>;
  getDevProjectsByCompany(companyId: string): Promise<DevProject[]>;
  getDevProject(id: string): Promise<DevProject | undefined>;
  createDevProject(data: InsertDevProject): Promise<DevProject>;
  updateDevProject(id: string, data: Partial<InsertDevProject>): Promise<DevProject | undefined>;
  deleteDevProject(id: string): Promise<void>;

  // Development Files
  getDevFiles(projectId: string): Promise<DevFile[]>;
  getDevFile(id: string): Promise<DevFile | undefined>;
  createDevFile(data: InsertDevFile): Promise<DevFile>;
  updateDevFile(id: string, data: Partial<InsertDevFile>): Promise<DevFile | undefined>;
  deleteDevFile(id: string): Promise<void>;

  // Development Logs
  getDevLogs(projectId: string): Promise<DevLog[]>;
  createDevLog(data: InsertDevLog): Promise<DevLog>;

  // Board Room Messages
  getBoardRoomMessages(companyId: string): Promise<BoardRoomMessage[]>;
  createBoardRoomMessage(data: InsertBoardRoomMessage): Promise<BoardRoomMessage>;
  clearBoardRoomMessages(companyId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Companies
  async getCompanies(): Promise<Company[]> {
    return await db.select().from(companies).orderBy(desc(companies.createdAt));
  }

  async getCompany(id: string): Promise<Company | undefined> {
    const [company] = await db.select().from(companies).where(eq(companies.id, id));
    return company;
  }

  async createCompany(data: InsertCompany): Promise<Company> {
    const [company] = await db.insert(companies).values(data).returning();
    return company;
  }

  async updateCompany(id: string, data: Partial<InsertCompany>): Promise<Company | undefined> {
    const [company] = await db.update(companies).set(data).where(eq(companies.id, id)).returning();
    return company;
  }

  async deleteCompany(id: string): Promise<void> {
    await db.delete(companies).where(eq(companies.id, id));
  }

  // Agents
  async getAgents(): Promise<Agent[]> {
    return await db.select().from(agents).orderBy(desc(agents.createdAt));
  }

  async getAgentsByCompany(companyId: string): Promise<Agent[]> {
    return await db.select().from(agents).where(eq(agents.companyId, companyId));
  }

  async getAgent(id: string): Promise<Agent | undefined> {
    const [agent] = await db.select().from(agents).where(eq(agents.id, id));
    return agent;
  }

  async createAgent(data: InsertAgent): Promise<Agent> {
    const [agent] = await db.insert(agents).values(data).returning();
    return agent;
  }

  async updateAgent(id: string, data: Partial<InsertAgent>): Promise<Agent | undefined> {
    const [agent] = await db.update(agents).set(data).where(eq(agents.id, id)).returning();
    return agent;
  }

  async deleteAgent(id: string): Promise<void> {
    await db.delete(agents).where(eq(agents.id, id));
  }

  // Agent Messages
  async getAgentMessages(companyId: string): Promise<AgentMessage[]> {
    return await db.select().from(agentMessages).where(eq(agentMessages.companyId, companyId)).orderBy(desc(agentMessages.createdAt));
  }

  async createAgentMessage(data: InsertAgentMessage): Promise<AgentMessage> {
    const [message] = await db.insert(agentMessages).values(data).returning();
    return message;
  }

  async updateMessageStatus(id: string, status: string): Promise<void> {
    await db.update(agentMessages).set({ status }).where(eq(agentMessages.id, id));
  }

  // Activities
  async getActivities(limit = 100): Promise<Activity[]> {
    return await db.select().from(activities).orderBy(desc(activities.createdAt)).limit(limit);
  }

  async getActivitiesByCompany(companyId: string): Promise<Activity[]> {
    return await db.select().from(activities).where(eq(activities.companyId, companyId)).orderBy(desc(activities.createdAt));
  }

  async createActivity(data: InsertActivity): Promise<Activity> {
    const [activity] = await db.insert(activities).values(data).returning();
    return activity;
  }

  // Memories
  async getMemories(): Promise<Memory[]> {
    return await db.select().from(memories).orderBy(desc(memories.importance), desc(memories.createdAt));
  }

  async getMemoriesByAgent(agentId: string): Promise<Memory[]> {
    return await db.select().from(memories).where(eq(memories.agentId, agentId)).orderBy(desc(memories.createdAt));
  }

  async getMemoriesByCompany(companyId: string): Promise<Memory[]> {
    return await db.select().from(memories).where(eq(memories.companyId, companyId)).orderBy(desc(memories.createdAt));
  }

  async createMemory(data: InsertMemory): Promise<Memory> {
    const [memory] = await db.insert(memories).values(data).returning();
    return memory;
  }

  async updateMemory(id: string, data: Partial<InsertMemory>): Promise<Memory | undefined> {
    const [memory] = await db.update(memories).set({ ...data, updatedAt: new Date() }).where(eq(memories.id, id)).returning();
    return memory;
  }

  async deleteMemory(id: string): Promise<void> {
    await db.delete(memories).where(eq(memories.id, id));
  }

  // Improvements
  async getImprovements(): Promise<Improvement[]> {
    return await db.select().from(improvements).orderBy(desc(improvements.createdAt));
  }

  async createImprovement(data: InsertImprovement): Promise<Improvement> {
    const [improvement] = await db.insert(improvements).values(data).returning();
    return improvement;
  }

  async updateImprovement(id: string, data: Partial<InsertImprovement>): Promise<Improvement | undefined> {
    const [improvement] = await db.update(improvements).set(data).where(eq(improvements.id, id)).returning();
    return improvement;
  }

  // Board Commands
  async getBoardCommands(limit = 50): Promise<BoardCommand[]> {
    return await db.select().from(boardCommands).orderBy(desc(boardCommands.createdAt)).limit(limit);
  }

  async createBoardCommand(data: InsertBoardCommand): Promise<BoardCommand> {
    const [command] = await db.insert(boardCommands).values(data).returning();
    return command;
  }

  async updateBoardCommand(id: string, data: Partial<BoardCommand>): Promise<BoardCommand | undefined> {
    const [command] = await db.update(boardCommands).set(data).where(eq(boardCommands.id, id)).returning();
    return command;
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(data: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(data).returning();
    return user;
  }

  // Files
  async getFiles(): Promise<File[]> {
    return await db.select().from(files).orderBy(desc(files.createdAt));
  }

  async getFilesByCompany(companyId: string): Promise<File[]> {
    return await db.select().from(files).where(eq(files.companyId, companyId)).orderBy(desc(files.createdAt));
  }

  async getFile(id: string): Promise<File | undefined> {
    const [file] = await db.select().from(files).where(eq(files.id, id));
    return file;
  }

  async createFile(data: InsertFile): Promise<File> {
    const [file] = await db.insert(files).values(data).returning();
    return file;
  }

  async deleteFile(id: string): Promise<void> {
    await db.delete(files).where(eq(files.id, id));
  }

  // Marketing Content
  async getMarketingContent(): Promise<MarketingContent[]> {
    return await db.select().from(marketingContent).orderBy(desc(marketingContent.createdAt));
  }

  async getMarketingContentByCompany(companyId: string): Promise<MarketingContent[]> {
    return await db.select().from(marketingContent).where(eq(marketingContent.companyId, companyId)).orderBy(desc(marketingContent.createdAt));
  }

  async getMarketingContentItem(id: string): Promise<MarketingContent | undefined> {
    const [content] = await db.select().from(marketingContent).where(eq(marketingContent.id, id));
    return content;
  }

  async createMarketingContent(data: InsertMarketingContent): Promise<MarketingContent> {
    const [content] = await db.insert(marketingContent).values(data).returning();
    return content;
  }

  async updateMarketingContent(id: string, data: Partial<InsertMarketingContent>): Promise<MarketingContent | undefined> {
    const [content] = await db.update(marketingContent).set(data).where(eq(marketingContent.id, id)).returning();
    return content;
  }

  async deleteMarketingContent(id: string): Promise<void> {
    await db.delete(marketingContent).where(eq(marketingContent.id, id));
  }

  // Financial Transactions
  async getFinancialTransactions(): Promise<FinancialTransaction[]> {
    return await db.select().from(financialTransactions).orderBy(desc(financialTransactions.transactionDate));
  }

  async getFinancialTransactionsByCompany(companyId: string): Promise<FinancialTransaction[]> {
    return await db.select().from(financialTransactions).where(eq(financialTransactions.companyId, companyId)).orderBy(desc(financialTransactions.transactionDate));
  }

  async getFinancialTransaction(id: string): Promise<FinancialTransaction | undefined> {
    const [transaction] = await db.select().from(financialTransactions).where(eq(financialTransactions.id, id));
    return transaction;
  }

  async createFinancialTransaction(data: InsertFinancialTransaction): Promise<FinancialTransaction> {
    const [transaction] = await db.insert(financialTransactions).values(data).returning();
    return transaction;
  }

  async updateFinancialTransaction(id: string, data: Partial<InsertFinancialTransaction>): Promise<FinancialTransaction | undefined> {
    const [transaction] = await db.update(financialTransactions).set(data).where(eq(financialTransactions.id, id)).returning();
    return transaction;
  }

  async deleteFinancialTransaction(id: string): Promise<void> {
    await db.delete(financialTransactions).where(eq(financialTransactions.id, id));
  }

  // Calendar Events
  async getCalendarEvents(): Promise<CalendarEvent[]> {
    return await db.select().from(calendarEvents).orderBy(desc(calendarEvents.startDate));
  }

  async getCalendarEventsByCompany(companyId: string): Promise<CalendarEvent[]> {
    return await db.select().from(calendarEvents).where(eq(calendarEvents.companyId, companyId)).orderBy(desc(calendarEvents.startDate));
  }

  async getCalendarEvent(id: string): Promise<CalendarEvent | undefined> {
    const [event] = await db.select().from(calendarEvents).where(eq(calendarEvents.id, id));
    return event;
  }

  async createCalendarEvent(data: InsertCalendarEvent): Promise<CalendarEvent> {
    const [event] = await db.insert(calendarEvents).values(data).returning();
    return event;
  }

  async updateCalendarEvent(id: string, data: Partial<InsertCalendarEvent>): Promise<CalendarEvent | undefined> {
    const [event] = await db.update(calendarEvents).set(data).where(eq(calendarEvents.id, id)).returning();
    return event;
  }

  async deleteCalendarEvent(id: string): Promise<void> {
    await db.delete(calendarEvents).where(eq(calendarEvents.id, id));
  }

  // Agent Metrics
  async getAgentMetrics(): Promise<AgentMetric[]> {
    return await db.select().from(agentMetrics).orderBy(desc(agentMetrics.recordedAt));
  }

  async getAgentMetricsByAgent(agentId: string): Promise<AgentMetric[]> {
    return await db.select().from(agentMetrics).where(eq(agentMetrics.agentId, agentId)).orderBy(desc(agentMetrics.recordedAt));
  }

  async createAgentMetric(data: InsertAgentMetric): Promise<AgentMetric> {
    const [metric] = await db.insert(agentMetrics).values(data).returning();
    return metric;
  }

  // Knowledge Base
  async getKnowledgeEntries(): Promise<KnowledgeEntry[]> {
    return await db.select().from(knowledgeBase).orderBy(desc(knowledgeBase.createdAt));
  }

  async getSharedKnowledge(): Promise<KnowledgeEntry[]> {
    return await db.select().from(knowledgeBase).where(eq(knowledgeBase.isShared, true)).orderBy(desc(knowledgeBase.successScore));
  }

  async getKnowledgeByCompany(companyId: string): Promise<KnowledgeEntry[]> {
    return await db.select().from(knowledgeBase).where(eq(knowledgeBase.companyId, companyId)).orderBy(desc(knowledgeBase.createdAt));
  }

  async getKnowledgeEntry(id: string): Promise<KnowledgeEntry | undefined> {
    const [entry] = await db.select().from(knowledgeBase).where(eq(knowledgeBase.id, id));
    return entry;
  }

  async createKnowledgeEntry(data: InsertKnowledgeEntry): Promise<KnowledgeEntry> {
    const [entry] = await db.insert(knowledgeBase).values(data).returning();
    return entry;
  }

  async updateKnowledgeEntry(id: string, data: Partial<InsertKnowledgeEntry>): Promise<KnowledgeEntry | undefined> {
    const [entry] = await db.update(knowledgeBase).set(data).where(eq(knowledgeBase.id, id)).returning();
    return entry;
  }

  async deleteKnowledgeEntry(id: string): Promise<void> {
    await db.delete(knowledgeBase).where(eq(knowledgeBase.id, id));
  }

  // Tasks
  async getTasks(): Promise<Task[]> {
    return await db.select().from(tasks).orderBy(desc(tasks.createdAt));
  }

  async getTasksByStatus(status: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.status, status)).orderBy(desc(tasks.createdAt));
  }

  async getTasksByCompany(companyId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.companyId, companyId)).orderBy(desc(tasks.createdAt));
  }

  async getOutstandingTasks(): Promise<Task[]> {
    return await db.select().from(tasks)
      .where(inArray(tasks.status, ["pending", "in_progress"]))
      .orderBy(desc(tasks.createdAt));
  }

  async getBlockedTasks(): Promise<Task[]> {
    return await db.select().from(tasks)
      .where(eq(tasks.status, "blocked_user"))
      .orderBy(desc(tasks.createdAt));
  }

  async getCompletedTasks(limit: number = 50): Promise<Task[]> {
    return await db.select().from(tasks)
      .where(eq(tasks.status, "completed"))
      .orderBy(desc(tasks.completedAt))
      .limit(limit);
  }

  async getTask(id: string): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    return task;
  }

  async createTask(data: InsertTask): Promise<Task> {
    const [task] = await db.insert(tasks).values(data).returning();
    return task;
  }

  async updateTask(id: string, data: Partial<InsertTask>): Promise<Task | undefined> {
    const updateData: Record<string, unknown> = { ...data, updatedAt: new Date() };
    if (data.status === "completed") {
      updateData.completedAt = new Date();
    }
    const [task] = await db.update(tasks).set(updateData).where(eq(tasks.id, id)).returning();
    return task;
  }

  async deleteTask(id: string): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  // Development Projects
  async getDevProjects(): Promise<DevProject[]> {
    return await db.select().from(devProjects).orderBy(desc(devProjects.createdAt));
  }

  async getDevProjectsByCompany(companyId: string): Promise<DevProject[]> {
    return await db.select().from(devProjects).where(eq(devProjects.companyId, companyId)).orderBy(desc(devProjects.createdAt));
  }

  async getDevProject(id: string): Promise<DevProject | undefined> {
    const [project] = await db.select().from(devProjects).where(eq(devProjects.id, id));
    return project;
  }

  async createDevProject(data: InsertDevProject): Promise<DevProject> {
    const [project] = await db.insert(devProjects).values(data).returning();
    return project;
  }

  async updateDevProject(id: string, data: Partial<InsertDevProject>): Promise<DevProject | undefined> {
    const [project] = await db.update(devProjects).set({ ...data, updatedAt: new Date() }).where(eq(devProjects.id, id)).returning();
    return project;
  }

  async deleteDevProject(id: string): Promise<void> {
    await db.delete(devProjects).where(eq(devProjects.id, id));
  }

  // Development Files
  async getDevFiles(projectId: string): Promise<DevFile[]> {
    return await db.select().from(devFiles).where(eq(devFiles.projectId, projectId)).orderBy(devFiles.path);
  }

  async getDevFile(id: string): Promise<DevFile | undefined> {
    const [file] = await db.select().from(devFiles).where(eq(devFiles.id, id));
    return file;
  }

  async createDevFile(data: InsertDevFile): Promise<DevFile> {
    const [file] = await db.insert(devFiles).values(data).returning();
    return file;
  }

  async updateDevFile(id: string, data: Partial<InsertDevFile>): Promise<DevFile | undefined> {
    const [file] = await db.update(devFiles).set({ ...data, updatedAt: new Date() }).where(eq(devFiles.id, id)).returning();
    return file;
  }

  async deleteDevFile(id: string): Promise<void> {
    await db.delete(devFiles).where(eq(devFiles.id, id));
  }

  // Development Logs
  async getDevLogs(projectId: string): Promise<DevLog[]> {
    return await db.select().from(devLogs).where(eq(devLogs.projectId, projectId)).orderBy(desc(devLogs.createdAt));
  }

  async createDevLog(data: InsertDevLog): Promise<DevLog> {
    const [log] = await db.insert(devLogs).values(data).returning();
    return log;
  }

  // Board Room Messages
  async getBoardRoomMessages(companyId: string): Promise<BoardRoomMessage[]> {
    return await db.select().from(boardRoomMessages).where(eq(boardRoomMessages.companyId, companyId)).orderBy(boardRoomMessages.createdAt);
  }

  async createBoardRoomMessage(data: InsertBoardRoomMessage): Promise<BoardRoomMessage> {
    const [message] = await db.insert(boardRoomMessages).values(data).returning();
    return message;
  }

  async clearBoardRoomMessages(companyId: string): Promise<void> {
    await db.delete(boardRoomMessages).where(eq(boardRoomMessages.companyId, companyId));
  }
}

export const storage = new DatabaseStorage();
