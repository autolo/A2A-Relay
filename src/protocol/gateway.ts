// A2A Relay Gateway - Core Server Implementation

import express, { Express, Request, Response, NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { v4 as uuidv4 } from 'uuid';
import type { AgentInfo, A2AMessage, TaskRequest, TaskResponse, DiscoveryQuery } from './types';

// In-memory registry (replace with Redis/DB in production)
class AgentRegistry {
  private agents: Map<string, AgentInfo> = new Map();
  private wsConnections: Map<string, WebSocket> = new Map();
  
  register(agent: AgentInfo, ws?: WebSocket): void {
    agent.lastSeenAt = Date.now();
    this.agents.set(agent.agentId, agent);
    if (ws) {
      this.wsConnections.set(agent.agentId, ws);
    }
  }
  
  deregister(agentId: string): boolean {
    this.agents.delete(agentId);
    this.wsConnections.delete(agentId);
    return true;
  }
  
  get(agentId: string): AgentInfo | undefined {
    return this.agents.get(agentId);
  }
  
  discover(query: DiscoveryQuery): AgentInfo[] {
    const results: AgentInfo[] = [];
    
    for (const agent of this.agents.values()) {
      // Filter by capabilities
      if (query.capabilities?.length) {
        const hasCapabilities = query.capabilities.every(cap => 
          agent.capabilities.includes(cap)
        );
        if (!hasCapabilities) continue;
      }
      
      // Filter by reliability
      if (query.minReliability && agent.reliability && agent.reliability < query.minReliability) {
        continue;
      }
      
      // Filter by protocol
      if (query.protocol && query.protocol !== 'any' && agent.protocol !== query.protocol) {
        continue;
      }
      
      results.push(agent);
      
      if (query.maxResults && results.length >= query.maxResults) {
        break;
      }
    }
    
    return results;
  }
  
  updateHeartbeat(agentId: string): boolean {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.lastSeenAt = Date.now();
      return true;
    }
    return false;
  }
  
  getAll(): AgentInfo[] {
    return Array.from(this.agents.values());
  }
  
  cleanupStaleAgents(maxAgeMs: number = 60000): number {
    const now = Date.now();
    let removed = 0;
    
    for (const [agentId, agent] of this.agents.entries()) {
      if (now - agent.lastSeenAt > maxAgeMs) {
        this.deregister(agentId);
        removed++;
      }
    }
    
    return removed;
  }
}

// Task Queue for async task processing
class TaskQueue {
  private tasks: Map<string, TaskRequest & { response?: Response }> = new Map();
  
  enqueue(task: TaskRequest, response: Response): string {
    this.tasks.set(task.id, { ...task, response });
    return task.id;
  }
  
  get(taskId: string): (TaskRequest & { response?: Response }) | undefined {
    return this.tasks.get(taskId);
  }
  
  complete(taskId: string, result: TaskResponse): void {
    const task = this.tasks.get(taskId);
    if (task?.response) {
      task.response.json({
        type: 'task_response',
        id: uuidv4(),
        timestamp: Date.now(),
        payload: result
      });
    }
    this.tasks.delete(taskId);
  }
}

// Gateway Server
export class A2AGateway {
  private app: Express;
  private server?: Server;
  private wss?: WebSocketServer;
  private registry: AgentRegistry;
  private taskQueue: TaskQueue;
  private heartbeatInterval?: NodeJS.Timeout;
  private cleanupInterval?: NodeJS.Timeout;
  
  constructor() {
    this.app = express();
    this.registry = new AgentRegistry();
    this.taskQueue = new TaskQueue();
    this.setupMiddleware();
    this.setupRoutes();
    this.setupWebSocket();
  }
  
  private setupMiddleware(): void {
    this.app.use(express.json());
    
    // Auth middleware
    this.app.use('/api/v1/messages', (req: Request, res: Response, next: NextFunction) => {
      const agentId = req.headers['x-agent-id'] as string;
      const auth = req.headers['authorization'] as string;
      
      // TODO: Implement proper auth validation
      (req as any).agentId = agentId;
      (req as any).auth = auth;
      
      next();
    });
  }
  
  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (_req: Request, res: Response) => {
      res.json({ status: 'ok', agents: this.registry.getAll().length });
    });
    
    // Message endpoint
    this.app.post('/api/v1/messages', async (req: Request, res: Response) => {
      try {
        const message = req.body as A2AMessage;
        await this.handleMessage(message, res);
      } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
      }
    });
    
    // Registry endpoints
    this.app.get('/api/v1/agents', (_req: Request, res: Response) => {
      res.json({ agents: this.registry.getAll() });
    });
    
    this.app.get('/api/v1/agents/:agentId', (req: Request, res: Response) => {
      const agent = this.registry.get(req.params.agentId);
      if (agent) {
        res.json(agent);
      } else {
        res.status(404).json({ error: 'Agent not found' });
      }
    });
    
    // Task endpoints
    this.app.get('/api/v1/tasks/:taskId', (req: Request, res: Response) => {
      const task = this.taskQueue.get(req.params.taskId);
      if (task) {
        res.json(task);
      } else {
        res.status(404).json({ error: 'Task not found' });
      }
    });
  }
  
  private setupWebSocket(): void {
    // WebSocket setup happens in start()
  }
  
  private async handleMessage(message: A2AMessage, res: Response): Promise<void> {
    const payload = message.payload as any;
    
    switch (message.type) {
      case 'register':
        await this.handleRegister(payload, res);
        break;
        
      case 'deregister':
        await this.handleDeregister(payload);
        res.json({ success: true });
        break;
        
      case 'discover':
        await this.handleDiscover(payload, res);
        break;
        
      case 'task_request':
        await this.handleTaskRequest(payload, res);
        break;
        
      case 'heartbeat':
        await this.handleHeartbeat(payload);
        res.json({ success: true });
        break;
        
      default:
        res.status(400).json({ error: `Unknown message type: ${message.type}` });
    }
  }
  
  private async handleRegister(payload: any, res: Response): Promise<void> {
    const agent = payload.agent as AgentInfo;
    this.registry.register(agent);
    
    res.json({
      type: 'register_response',
      id: uuidv4(),
      timestamp: Date.now(),
      payload: { success: true, agentId: agent.agentId }
    });
  }
  
  private async handleDeregister(payload: any): Promise<void> {
    this.registry.deregister(payload.agentId);
  }
  
  private async handleDiscover(payload: any, res: Response): Promise<void> {
    const query = payload.query as DiscoveryQuery;
    const agents = this.registry.discover(query);
    
    res.json({
      type: 'discover_response',
      id: uuidv4(),
      timestamp: Date.now(),
      payload: { agents, requestId: payload.requestId }
    });
  }
  
  private async handleTaskRequest(payload: any, res: Response): Promise<void> {
    const task = payload as TaskRequest;
    
    // Forward to target agent via WebSocket if online
    const targetWs = this.registry.get(task.targetAgent);
    
    if (targetWs) {
      // TODO: Forward to target agent's WebSocket
      this.taskQueue.enqueue(task, res);
    } else {
      // Queue for later or reject
      res.status(404).json({
        type: 'error',
        id: uuidv4(),
        timestamp: Date.now(),
        payload: { error: 'Target agent not found or offline' }
      });
    }
  }
  
  private async handleHeartbeat(payload: any): Promise<void> {
    this.registry.updateHeartbeat(payload.agentId);
  }
  
  start(port: number = 8080): Promise<void> {
    return new Promise((resolve) => {
      this.server = this.app.listen(port, () => {
        console.log(`[A2A Gateway] Server running on port ${port}`);
        
        // Setup WebSocket
        this.wss = new WebSocketServer({ server: this.server });
        
        this.wss.on('connection', (ws: WebSocket, req) => {
          const agentId = new URL(req.url || '', `http://localhost:${port}`).searchParams.get('agentId');
          
          if (agentId) {
            const agent = this.registry.get(agentId);
            if (agent) {
              this.registry.register(agent, ws);
            }
          }
          
          ws.on('message', (data) => {
            try {
              const message = JSON.parse(data.toString()) as A2AMessage;
              this.handleWebSocketMessage(message, ws);
            } catch (e) {
              console.error('[A2A Gateway] Invalid WebSocket message:', e);
            }
          });
          
          ws.on('close', () => {
            console.log('[A2A Gateway] WebSocket connection closed');
          });
        });
        
        // Heartbeat check every 30s
        this.heartbeatInterval = setInterval(() => {
          for (const agent of this.registry.getAll()) {
            if (Date.now() - agent.lastSeenAt > 60000) {
              console.log(`[A2A Gateway] Agent ${agent.agentId} missed heartbeat`);
            }
          }
        }, 30000);
        
        // Cleanup stale agents every 5 min
        this.cleanupInterval = setInterval(() => {
          const removed = this.registry.cleanupStaleAgents();
          if (removed > 0) {
            console.log(`[A2A Gateway] Cleaned up ${removed} stale agents`);
          }
        }, 300000);
        
        resolve();
      });
    });
  }
  
  private async handleWebSocketMessage(message: A2AMessage, ws: WebSocket): Promise<void> {
    // Handle WebSocket-specific messages
    console.log(`[A2A Gateway] WebSocket message: ${message.type}`);
  }
  
  async stop(): Promise<void> {
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    if (this.cleanupInterval) clearInterval(this.cleanupInterval);
    if (this.wss) this.wss.close();
    if (this.server) this.server.close();
  }
}

// CLI entry point
if (require.main === module) {
  const port = parseInt(process.env.PORT || '8080', 10);
  const gateway = new A2AGateway();
  
  gateway.start(port).catch(console.error);
  
  process.on('SIGTERM', async () => {
    console.log('[A2A Gateway] Shutting down...');
    await gateway.stop();
    process.exit(0);
  });
}

export { A2AGateway, AgentRegistry, TaskQueue };
