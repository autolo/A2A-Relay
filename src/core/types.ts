// A2A Relay - TypeScript SDK Core Types

export interface AgentInfo {
  agentId: string;
  name: string;
  capabilities: string[];
  protocol: 'a2a' | 'mcp' | 'hybrid';
  version: string;
  endpoint?: string;
  metadata?: Record<string, unknown>;
  reliability?: number; // 0-1, based on uptime + response rate
  registeredAt: number;
  lastSeenAt: number;
}

export interface AgentCapability {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  costEstimate?: number; // in microcredits
}

export interface TaskRequest {
  id: string;
  type: string;
  input: Record<string, unknown>;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  targetAgent: string;
  sourceAgent: string;
  callbackUrl?: string;
  deadline?: number;
  budget?: number; // max microcredits willing to pay
}

export interface TaskResponse {
  taskId: string;
  status: 'pending' | 'negotiating' | 'accepted' | 'rejected' | 'completed' | 'failed';
  output?: Record<string, unknown>;
  error?: string;
  cost?: number;
  completedAt?: number;
}

export interface NegotiationOffer {
  taskId: string;
  proposedCost: number;
  proposedDeadline: number;
  sla: {
    reliability: number;
    maxRetries: number;
    compensation?: number;
  };
  capabilities: string[]; // subset of task requirements
}

export interface NegotiationResponse {
  accepted: boolean;
  counterOffer?: NegotiationOffer;
  reason?: string;
}

export interface DiscoveryQuery {
  capabilities?: string[];
  minReliability?: number;
  protocol?: 'a2a' | 'mcp' | 'any';
  maxResults?: number;
}

export interface RelayConfig {
  gatewayUrl: string;
  agentId: string;
  agentSecret?: string;
  timeout?: number;
  retryAttempts?: number;
}

// Protocol Message Types
export interface A2AMessage {
  type: 'register' | 'deregister' | 'discover' | 'discover_response' | 
        'task_request' | 'task_response' | 'negotiate' | 'negotiation_response' |
        'heartbeat' | 'error';
  id: string;
  timestamp: number;
  payload: unknown;
}

export interface RegisterPayload {
  agent: AgentInfo;
  authToken?: string;
}

export interface DiscoverPayload {
  query: DiscoveryQuery;
  requesterInfo: Pick<AgentInfo, 'agentId' | 'name'>;
}

export interface DiscoverResponsePayload {
  agents: AgentInfo[];
  requestId: string;
}

// Registry Events
export type RegistryEventType = 
  | 'agent:registered' 
  | 'agent:deregistered' 
  | 'agent:updated' 
  | 'agent:heartbeat';

export interface RegistryEvent {
  type: RegistryEventType;
  agentId: string;
  timestamp: number;
  data?: Partial<AgentInfo>;
}
