// A2A Relay - TypeScript SDK Client

import { v4 as uuidv4 } from 'uuid';
import type {
  AgentInfo,
  TaskRequest,
  TaskResponse,
  DiscoveryQuery,
  RelayConfig,
  NegotiationOffer,
  NegotiationResponse,
  A2AMessage,
  RegistryEvent
} from './types';

export class A2ARelayClient {
  private config: Required<RelayConfig>;
  private agentInfo?: AgentInfo;
  private eventListeners: Map<string, Set<(event: RegistryEvent) => void>> = new Map();

  constructor(config: RelayConfig) {
    this.config = {
      gatewayUrl: config.gatewayUrl.replace(/\/$/, ''),
      agentId: config.agentId,
      agentSecret: config.agentSecret || '',
      timeout: config.timeout || 30000,
      retryAttempts: config.retryAttempts || 3
    };
  }

  /**
   * Register this agent with the relay gateway
   */
  async register(info: Omit<AgentInfo, 'agentId' | 'registeredAt' | 'lastSeenAt'>): Promise<void> {
    this.agentInfo = {
      ...info,
      agentId: this.config.agentId,
      registeredAt: Date.now(),
      lastSeenAt: Date.now()
    };

    const message: A2AMessage = {
      type: 'register',
      id: uuidv4(),
      timestamp: Date.now(),
      payload: {
        agent: this.agentInfo,
        authToken: this.config.agentSecret
      }
    };

    await this.sendMessage(message);
    console.log(`[A2A Relay] Agent ${this.config.agentId} registered successfully`);
  }

  /**
   * Deregister this agent from the relay
   */
  async deregister(): Promise<void> {
    if (!this.agentInfo) {
      throw new Error('Agent not registered');
    }

    const message: A2AMessage = {
      type: 'deregister',
      id: uuidv4(),
      timestamp: Date.now(),
      payload: { agentId: this.config.agentId }
    };

    await this.sendMessage(message);
    this.agentInfo = undefined;
    console.log(`[A2A Relay] Agent ${this.config.agentId} deregistered`);
  }

  /**
   * Discover agents matching criteria
   */
  async discover(query: DiscoveryQuery): Promise<AgentInfo[]> {
    const message: A2AMessage = {
      type: 'discover',
      id: uuidv4(),
      timestamp: Date.now(),
      payload: {
        query,
        requesterInfo: {
          agentId: this.config.agentId,
          name: this.agentInfo?.name || 'Unknown'
        }
      }
    };

    const response = await this.sendMessage(message, true);
    return (response.payload as { agents: AgentInfo[] }).agents;
  }

  /**
   * Send a task to a target agent
   */
  async sendTask(task: Omit<TaskRequest, 'id' | 'sourceAgent'>): Promise<TaskResponse> {
    const taskRequest: TaskRequest = {
      ...task,
      id: uuidv4(),
      sourceAgent: this.config.agentId
    };

    const message: A2AMessage = {
      type: 'task_request',
      id: uuidv4(),
      timestamp: Date.now(),
      payload: taskRequest
    };

    const response = await this.sendMessage(message, true);
    return response.payload as TaskResponse;
  }

  /**
   * Negotiate task terms with a target agent
   */
  async negotiate(offer: NegotiationOffer): Promise<NegotiationResponse> {
    const message: A2AMessage = {
      type: 'negotiate',
      id: uuidv4(),
      timestamp: Date.now(),
      payload: offer
    };

    const response = await this.sendMessage(message, true);
    return response.payload as NegotiationResponse;
  }

  /**
   * Send heartbeat to maintain registration
   */
  async heartbeat(): Promise<void> {
    const message: A2AMessage = {
      type: 'heartbeat',
      id: uuidv4(),
      timestamp: Date.now(),
      payload: { agentId: this.config.agentId }
    };

    await this.sendMessage(message);
  }

  /**
   * Subscribe to registry events
   */
  on(event: RegistryEvent['type'], callback: (event: RegistryEvent) => void): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(callback);
  }

  /**
   * Unsubscribe from registry events
   */
  off(event: RegistryEvent['type'], callback: (event: RegistryEvent) => void): void {
    this.eventListeners.get(event)?.delete(callback);
  }

  /**
   * Get current agent info
   */
  getAgentInfo(): AgentInfo | undefined {
    return this.agentInfo;
  }

  // Private methods
  private async sendMessage(message: A2AMessage, expectResponse = false): Promise<A2AMessage> {
    const url = `${this.config.gatewayUrl}/api/v1/messages`;
    
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Agent-ID': this.config.agentId,
          ...(this.config.agentSecret && { 'Authorization': `Bearer ${this.config.agentSecret}` })
        },
        body: JSON.stringify(message),
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`Gateway returned ${response.status}: ${response.statusText}`);
      }

      if (expectResponse) {
        return response.json() as Promise<A2AMessage>;
      }
      
      return { ...message, type: 'error', payload: { error: 'No response expected' } };
    } catch (error) {
      clearTimeout(timeout);
      throw new Error(`Failed to send message: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

// Export types
export * from './types';
