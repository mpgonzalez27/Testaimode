import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, boolean, integer, decimal } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Companies table - represents each startup/business
export const companies = pgTable("companies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").notNull().default("active"), // active, paused, archived
  industry: text("industry"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const companiesRelations = relations(companies, ({ many }) => ({
  agents: many(agents),
  activities: many(activities),
  memories: many(memories),
}));

// Agent roles enum values
export const agentRoles = ["CEO", "CFO", "LEGAL", "HR", "CTO", "CMO", "COO", "DEVELOPER"] as const;
export type AgentRole = typeof agentRoles[number];

// Agents table - AI agents assigned to companies
export const agents = pgTable("agents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // CEO, CFO, LEGAL, HR, CTO, CMO, COO
  name: text("name").notNull(),
  status: text("status").notNull().default("idle"), // idle, active, processing
  systemPrompt: text("system_prompt"),
  capabilities: jsonb("capabilities").$type<string[]>().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const agentsRelations = relations(agents, ({ one, many }) => ({
  company: one(companies, {
    fields: [agents.companyId],
    references: [companies.id],
  }),
  sentMessages: many(agentMessages, { relationName: "sender" }),
  receivedMessages: many(agentMessages, { relationName: "receiver" }),
  activities: many(activities),
  memories: many(memories),
}));

// Agent messages - communication between agents
export const agentMessages = pgTable("agent_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  senderId: varchar("sender_id").notNull().references(() => agents.id, { onDelete: "cascade" }),
  receiverId: varchar("receiver_id").references(() => agents.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  messageType: text("message_type").notNull().default("direct"), // direct, broadcast, task
  status: text("status").notNull().default("pending"), // pending, delivered, processed
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const agentMessagesRelations = relations(agentMessages, ({ one }) => ({
  company: one(companies, {
    fields: [agentMessages.companyId],
    references: [companies.id],
  }),
  sender: one(agents, {
    fields: [agentMessages.senderId],
    references: [agents.id],
    relationName: "sender",
  }),
  receiver: one(agents, {
    fields: [agentMessages.receiverId],
    references: [agents.id],
    relationName: "receiver",
  }),
}));

// Activities - log of all agent actions and decisions
export const activities = pgTable("activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  activityType: text("activity_type").notNull(), // command, decision, communication, task, system
  title: text("title").notNull(),
  description: text("description"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const activitiesRelations = relations(activities, ({ one }) => ({
  company: one(companies, {
    fields: [activities.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [activities.agentId],
    references: [agents.id],
  }),
}));

// Memories - persistent memory storage for agents
export const memories = pgTable("memories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  memoryType: text("memory_type").notNull(), // decision, learning, context, preference
  key: text("key").notNull(),
  content: text("content").notNull(),
  tags: jsonb("tags").$type<string[]>().default([]),
  importance: integer("importance").default(5), // 1-10 scale
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const memoriesRelations = relations(memories, ({ one }) => ({
  company: one(companies, {
    fields: [memories.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [memories.agentId],
    references: [agents.id],
  }),
}));

// System improvements - suggestions from agents to improve the system
export const improvements = pgTable("improvements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  category: text("category").notNull(), // workflow, integration, performance, feature
  title: text("title").notNull(),
  description: text("description").notNull(),
  priority: text("priority").notNull().default("medium"), // low, medium, high, critical
  status: text("status").notNull().default("suggested"), // suggested, reviewing, approved, implemented, rejected
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Board commands - commands issued by the board chair
export const boardCommands = pgTable("board_commands", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  command: text("command").notNull(),
  status: text("status").notNull().default("pending"), // pending, processing, completed, failed
  result: text("result"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

// Files - stored in object storage
export const files = pgTable("files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  path: text("path").notNull(),
  mimeType: text("mime_type"),
  size: integer("size"),
  category: text("category").notNull().default("document"), // document, marketing, code, other
  isPublic: boolean("is_public").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const filesRelations = relations(files, ({ one }) => ({
  company: one(companies, {
    fields: [files.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [files.agentId],
    references: [agents.id],
  }),
}));

// Marketing content - AI-generated marketing materials
export const marketingContent = pgTable("marketing_content", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  contentType: text("content_type").notNull(), // social_post, landing_page, ad_copy, email, blog
  title: text("title").notNull(),
  content: text("content").notNull(),
  platform: text("platform"), // twitter, linkedin, facebook, instagram, google_ads, email
  status: text("status").notNull().default("draft"), // draft, reviewed, approved, published
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const marketingContentRelations = relations(marketingContent, ({ one }) => ({
  company: one(companies, {
    fields: [marketingContent.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [marketingContent.agentId],
    references: [agents.id],
  }),
}));

// Financial transactions - accounting records for companies
export const financialTransactions = pgTable("financial_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  transactionType: text("transaction_type").notNull(), // revenue, expense, investment, loan, transfer
  category: text("category").notNull(), // sales, payroll, marketing, operations, legal, technology, other
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  description: text("description").notNull(),
  vendor: text("vendor"),
  reference: text("reference"), // invoice number, receipt number, etc.
  status: text("status").notNull().default("pending"), // pending, approved, completed, rejected
  transactionDate: timestamp("transaction_date").defaultNow().notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const financialTransactionsRelations = relations(financialTransactions, ({ one }) => ({
  company: one(companies, {
    fields: [financialTransactions.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [financialTransactions.agentId],
    references: [agents.id],
  }),
}));

// Calendar events - scheduling and deadline tracking
export const calendarEvents = pgTable("calendar_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  eventType: text("event_type").notNull(), // meeting, deadline, milestone, review, task
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  allDay: boolean("all_day").default(false),
  priority: text("priority").notNull().default("medium"), // low, medium, high, critical
  status: text("status").notNull().default("scheduled"), // scheduled, in_progress, completed, cancelled
  location: text("location"),
  attendees: jsonb("attendees").$type<string[]>().default([]),
  reminders: jsonb("reminders").$type<{ time: string; type: string }[]>().default([]),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const calendarEventsRelations = relations(calendarEvents, ({ one }) => ({
  company: one(companies, {
    fields: [calendarEvents.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [calendarEvents.agentId],
    references: [agents.id],
  }),
}));

// Agent performance metrics - for self-diagnostics
export const agentMetrics = pgTable("agent_metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  agentId: varchar("agent_id").notNull().references(() => agents.id, { onDelete: "cascade" }),
  metricType: text("metric_type").notNull(), // response_time, task_completion, accuracy, collaboration
  value: decimal("value", { precision: 10, scale: 4 }).notNull(),
  context: text("context"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
});

export const agentMetricsRelations = relations(agentMetrics, ({ one }) => ({
  agent: one(agents, {
    fields: [agentMetrics.agentId],
    references: [agents.id],
  }),
}));

// Knowledge base - cross-company learning
export const knowledgeBase = pgTable("knowledge_base", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  category: text("category").notNull(), // strategy, process, insight, best_practice
  title: text("title").notNull(),
  content: text("content").notNull(),
  tags: jsonb("tags").$type<string[]>().default([]),
  successScore: integer("success_score").default(0), // 0-100 effectiveness rating
  usageCount: integer("usage_count").default(0),
  isShared: boolean("is_shared").default(false), // shareable across companies
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const knowledgeBaseRelations = relations(knowledgeBase, ({ one }) => ({
  company: one(companies, {
    fields: [knowledgeBase.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [knowledgeBase.agentId],
    references: [agents.id],
  }),
}));

// Development projects - software being built for companies
export const devProjects = pgTable("dev_projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  description: text("description"),
  projectType: text("project_type").notNull().default("web_app"), // web_app, mobile_app, api, library, script
  techStack: jsonb("tech_stack").$type<string[]>().default([]),
  status: text("status").notNull().default("planning"), // planning, in_progress, testing, deployed, paused
  progress: integer("progress").default(0), // 0-100
  repository: text("repository"), // git repo URL if applicable
  deploymentUrl: text("deployment_url"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const devProjectsRelations = relations(devProjects, ({ one, many }) => ({
  company: one(companies, {
    fields: [devProjects.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [devProjects.agentId],
    references: [agents.id],
  }),
  files: many(devFiles),
  logs: many(devLogs),
}));

// Development files - code files within projects
export const devFiles = pgTable("dev_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => devProjects.id, { onDelete: "cascade" }),
  path: text("path").notNull(), // file path within project
  filename: text("filename").notNull(),
  language: text("language").notNull().default("typescript"), // typescript, javascript, python, etc
  content: text("content").notNull(),
  version: integer("version").default(1),
  status: text("status").notNull().default("draft"), // draft, review, approved, deployed
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const devFilesRelations = relations(devFiles, ({ one }) => ({
  project: one(devProjects, {
    fields: [devFiles.projectId],
    references: [devProjects.id],
  }),
}));

// Development logs - build and activity logs
export const devLogs = pgTable("dev_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => devProjects.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "set null" }),
  logType: text("log_type").notNull(), // build, test, deploy, error, info, code_gen
  title: text("title").notNull(),
  content: text("content").notNull(),
  status: text("status").notNull().default("info"), // info, success, warning, error
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const devLogsRelations = relations(devLogs, ({ one }) => ({
  project: one(devProjects, {
    fields: [devLogs.projectId],
    references: [devProjects.id],
  }),
  agent: one(agents, {
    fields: [devLogs.agentId],
    references: [agents.id],
  }),
}));

// Task status enum values
export const taskStatuses = ["pending", "in_progress", "blocked_user", "completed", "cancelled"] as const;
export type TaskStatus = typeof taskStatuses[number];

// Task priority enum values
export const taskPriorities = ["low", "medium", "high", "critical"] as const;
export type TaskPriority = typeof taskPriorities[number];

// Tasks table - trackable work items for agents
export const tasks = pgTable("tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id, { onDelete: "cascade" }),
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("pending"), // pending, in_progress, blocked_user, completed, cancelled
  priority: text("priority").notNull().default("medium"), // low, medium, high, critical
  blockedReason: text("blocked_reason"), // Reason for blocking if status is blocked_user
  source: text("source").notNull().default("agent"), // agent, board, system
  dueDate: timestamp("due_date"),
  completedAt: timestamp("completed_at"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const tasksRelations = relations(tasks, ({ one }) => ({
  company: one(companies, {
    fields: [tasks.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [tasks.agentId],
    references: [agents.id],
  }),
}));

// Board room messages - chat between user (board chair) and agents
export const boardRoomMessages = pgTable("board_room_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  senderType: text("sender_type").notNull(), // "user" or "agent"
  agentId: varchar("agent_id").references(() => agents.id, { onDelete: "cascade" }), // null if sender is user
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const boardRoomMessagesRelations = relations(boardRoomMessages, ({ one }) => ({
  company: one(companies, {
    fields: [boardRoomMessages.companyId],
    references: [companies.id],
  }),
  agent: one(agents, {
    fields: [boardRoomMessages.agentId],
    references: [agents.id],
  }),
}));

// Users table (basic auth)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

// Insert schemas
export const insertCompanySchema = createInsertSchema(companies).omit({ id: true, createdAt: true });
export const insertAgentSchema = createInsertSchema(agents).omit({ id: true, createdAt: true });
export const insertAgentMessageSchema = createInsertSchema(agentMessages).omit({ id: true, createdAt: true });
export const insertActivitySchema = createInsertSchema(activities).omit({ id: true, createdAt: true });
export const insertMemorySchema = createInsertSchema(memories).omit({ id: true, createdAt: true, updatedAt: true });
export const insertImprovementSchema = createInsertSchema(improvements).omit({ id: true, createdAt: true });
export const insertBoardCommandSchema = createInsertSchema(boardCommands).omit({ id: true, createdAt: true, completedAt: true });
export const insertFileSchema = createInsertSchema(files).omit({ id: true, createdAt: true });
export const insertMarketingContentSchema = createInsertSchema(marketingContent).omit({ id: true, createdAt: true });
export const insertFinancialTransactionSchema = createInsertSchema(financialTransactions).omit({ id: true, createdAt: true });
export const insertCalendarEventSchema = createInsertSchema(calendarEvents).omit({ id: true, createdAt: true });
export const insertAgentMetricSchema = createInsertSchema(agentMetrics).omit({ id: true, recordedAt: true });
export const insertKnowledgeBaseSchema = createInsertSchema(knowledgeBase).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true, createdAt: true, updatedAt: true, completedAt: true });
export const insertUserSchema = createInsertSchema(users).pick({ username: true, password: true });
export const insertDevProjectSchema = createInsertSchema(devProjects).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDevFileSchema = createInsertSchema(devFiles).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDevLogSchema = createInsertSchema(devLogs).omit({ id: true, createdAt: true });
export const insertBoardRoomMessageSchema = createInsertSchema(boardRoomMessages).omit({ id: true, createdAt: true });

// Types
export type Company = typeof companies.$inferSelect;
export type InsertCompany = z.infer<typeof insertCompanySchema>;

export type Agent = typeof agents.$inferSelect;
export type InsertAgent = z.infer<typeof insertAgentSchema>;

export type AgentMessage = typeof agentMessages.$inferSelect;
export type InsertAgentMessage = z.infer<typeof insertAgentMessageSchema>;

export type Activity = typeof activities.$inferSelect;
export type InsertActivity = z.infer<typeof insertActivitySchema>;

export type Memory = typeof memories.$inferSelect;
export type InsertMemory = z.infer<typeof insertMemorySchema>;

export type Improvement = typeof improvements.$inferSelect;
export type InsertImprovement = z.infer<typeof insertImprovementSchema>;

export type BoardCommand = typeof boardCommands.$inferSelect;
export type InsertBoardCommand = z.infer<typeof insertBoardCommandSchema>;

export type File = typeof files.$inferSelect;
export type InsertFile = z.infer<typeof insertFileSchema>;

export type MarketingContent = typeof marketingContent.$inferSelect;
export type InsertMarketingContent = z.infer<typeof insertMarketingContentSchema>;

export type FinancialTransaction = typeof financialTransactions.$inferSelect;
export type InsertFinancialTransaction = z.infer<typeof insertFinancialTransactionSchema>;

export type CalendarEvent = typeof calendarEvents.$inferSelect;
export type InsertCalendarEvent = z.infer<typeof insertCalendarEventSchema>;

export type AgentMetric = typeof agentMetrics.$inferSelect;
export type InsertAgentMetric = z.infer<typeof insertAgentMetricSchema>;

export type KnowledgeEntry = typeof knowledgeBase.$inferSelect;
export type InsertKnowledgeEntry = z.infer<typeof insertKnowledgeBaseSchema>;

export type Task = typeof tasks.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type DevProject = typeof devProjects.$inferSelect;
export type InsertDevProject = z.infer<typeof insertDevProjectSchema>;

export type DevFile = typeof devFiles.$inferSelect;
export type InsertDevFile = z.infer<typeof insertDevFileSchema>;

export type DevLog = typeof devLogs.$inferSelect;
export type InsertDevLog = z.infer<typeof insertDevLogSchema>;

export type BoardRoomMessage = typeof boardRoomMessages.$inferSelect;
export type InsertBoardRoomMessage = z.infer<typeof insertBoardRoomMessageSchema>;
