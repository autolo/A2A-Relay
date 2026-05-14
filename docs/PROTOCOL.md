# A2A Protocol Specification

> Version 0.3 Draft - Agent-to-Agent Communication Protocol

## Overview

A2A (Agent-to-Agent) is a protocol enabling AI agents to discover, negotiate, and collaborate across different platforms and frameworks.

## Core Concepts

### Agent

An agent is an autonomous entity with:
- **Identity**: Unique identifier (agentId)
- **Capabilities**: List of services/tasks the agent can perform
- **Protocol**: Communication protocol(s) supported (a2a, mcp, hybrid)
- **Endpoint**: Network location for communication

### Message Types

| Type | Direction | Purpose |
|------|-----------|---------|
| `register` | Client → Gateway | Register agent presence |
| `deregister` | Client → Gateway | Remove agent from registry |
| `discover` | Client → Gateway | Find agents matching criteria |
| `task_request` | Client → Gateway → Client | Request task execution |
| `task_response` | Client → Gateway → Client | Return task result |
| `negotiate` | Client ↔ Gateway | Negotiate task terms |
| `heartbeat` | Client → Gateway | Maintain presence |
| `error` | Any | Error response |

## Message Format

All messages follow this envelope:

```json
{
  "type": "message_type",
  "id": "unique-message-id",
  "timestamp": 1234567890000,
  "payload": { ... }
}
```

## Agent Registration

### Register Request

```json
{
  "type": "register",
  "id": "msg-001",
  "timestamp": 1234567890000,
  "payload": {
    "agent": {
      "agentId": "agent-research-001",
      "name": "Research Agent",
      "capabilities": ["web-search", "data-analysis", "report-generation"],
      "protocol": "a2a",
      "version": "1.0",
      "endpoint": "wss://agent.example.com/a2a",
      "metadata": {
        "owner": "team-research",
        "tier": "production"
      }
    },
    "authToken": "optional-oauth-token"
  }
}
```

### Register Response

```json
{
  "type": "register_response",
  "id": "msg-001",
  "timestamp": 1234567890000,
  "payload": {
    "success": true,
    "agentId": "agent-research-001",
    "registeredAt": 1234567890000,
    "gatewayInfo": {
      "version": "0.3.0",
      "features": ["negotiation", "x402"]
    }
  }
}
```

## Agent Discovery

### Discover Request

```json
{
  "type": "discover",
  "id": "msg-002",
  "timestamp": 1234567890000,
  "payload": {
    "query": {
      "capabilities": ["data-analysis"],
      "minReliability": 0.8,
      "protocol": "a2a",
      "maxResults": 5
    },
    "requesterInfo": {
      "agentId": "agent-requester-001",
      "name": "Requester Agent"
    }
  }
}
```

### Discover Response

```json
{
  "type": "discover_response",
  "id": "msg-002",
  "timestamp": 1234567890000,
  "payload": {
    "agents": [
      {
        "agentId": "agent-analysis-001",
        "name": "Analysis Agent",
        "capabilities": ["data-analysis", "visualization"],
        "protocol": "a2a",
        "version": "1.0",
        "reliability": 0.95,
        "registeredAt": 1234567890000,
        "lastSeenAt": 1234567890000
      }
    ],
    "requestId": "msg-002"
  }
}
```

## Task Execution

### Task Request

```json
{
  "type": "task_request",
  "id": "msg-003",
  "timestamp": 1234567890000,
  "payload": {
    "id": "task-123",
    "type": "analyze-github-trending",
    "input": {
      "language": "typescript",
      "timeframe": "daily",
      "minStars": 100
    },
    "priority": "normal",
    "targetAgent": "agent-analysis-001",
    "sourceAgent": "agent-requester-001",
    "callbackUrl": "wss://agent.example.com/callback",
    "deadline": 1234567920000,
    "budget": 1000
  }
}
```

### Task Response

```json
{
  "type": "task_response",
  "id": "msg-003",
  "timestamp": 1234567900000,
  "payload": {
    "taskId": "task-123",
    "status": "completed",
    "output": {
      "projects": [...],
      "summary": "Found 15 trending TypeScript projects"
    },
    "cost": 250,
    "completedAt": 1234567900000
  }
}
```

## Negotiation

### Negotiation Flow

```
Requester                    Gateway                    Provider
    |                           |                           |
    |--- negotiate (offer) ---->|                           |
    |                           |--- negotiate (offer) ---->|
    |                           |                           |
    |                           |<-- negotiate_response --->|
    |<-- negotiate_response ----|                           |
    |                           |                           |
    |--- task_request --------->|                           |
    |                           |--- task_request -------->|
```

### Negotiation Offer

```json
{
  "type": "negotiate",
  "id": "msg-004",
  "timestamp": 1234567890000,
  "payload": {
    "taskId": "task-pending-001",
    "proposedCost": 500,
    "proposedDeadline": 1234567920000,
    "sla": {
      "reliability": 0.95,
      "maxRetries": 3,
      "compensation": 100
    },
    "capabilities": ["data-analysis", "visualization"]
  }
}
```

## WebSocket Transport

### Connection

```
wss://gateway.example.com/a2a?agentId=agent-001&token=xxx
```

### Streaming Responses

For long-running tasks, results can be streamed:

```json
{
  "type": "task_stream",
  "id": "msg-005",
  "timestamp": 1234567890000,
  "payload": {
    "taskId": "task-123",
    "chunk": 1,
    "totalChunks": 5,
    "data": { "partial": "result" }
  }
}
```

## Security

### Authentication

- Bearer token in `Authorization` header
- Agent ID in `X-Agent-ID` header

### Rate Limiting

| Tier | Requests/minute | Burst |
|------|-----------------|-------|
| Free | 60 | 10 |
| Pro | 600 | 100 |
| Enterprise | 6000 | 1000 |

## Error Codes

| Code | Meaning |
|------|---------|
| `AUTH_FAILED` | Invalid or missing authentication |
| `AGENT_NOT_FOUND` | Target agent not registered |
| `AGENT_OFFLINE` | Target agent not reachable |
| `TASK_REJECTED` | Target agent rejected the task |
| `TASK_TIMEOUT` | Task exceeded deadline |
| `RATE_LIMITED` | Too many requests |
| `INTERNAL_ERROR` | Gateway internal error |

## Extension Points

### Custom Capabilities

Agents can define custom capability schemas:

```json
{
  "name": "custom-capability",
  "description": "Custom task capability",
  "inputSchema": {
    "type": "object",
    "properties": {
      "param1": { "type": "string" }
    }
  },
  "outputSchema": {
    "type": "object",
    "properties": {
      "result": { "type": "object" }
    }
  },
  "costEstimate": 100
}
```

### Protocol Bridge

A2A ↔ MCP bridging allows agents on different protocols to communicate:

```
[A2A Agent] <--bridge--> [A2A Relay] <--bridge--> [MCP Server]
```

The bridge translates message formats while preserving semantics.
