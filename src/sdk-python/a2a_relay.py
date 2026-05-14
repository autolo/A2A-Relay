# A2A Relay - Python SDK

"""
Python SDK for A2A Relay Agent Communication Gateway
"""

import json
import uuid
import time
from typing import Optional, List, Dict, Any, Callable
from dataclasses import dataclass, field
from enum import Enum
import requests

class TaskPriority(Enum):
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    URGENT = "urgent"

class TaskStatus(Enum):
    PENDING = "pending"
    NEGOTIATING = "negotiating"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    COMPLETED = "completed"
    FAILED = "failed"

@dataclass
class AgentInfo:
    agent_id: str
    name: str
    capabilities: List[str]
    protocol: str = "a2a"  # 'a2a', 'mcp', 'hybrid'
    version: str = "1.0"
    endpoint: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    reliability: float = 1.0
    registered_at: int = field(default_factory=lambda: int(time.time() * 1000))
    last_seen_at: int = field(default_factory=lambda: int(time.time() * 1000))

@dataclass
class TaskRequest:
    task_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    type: str = ""
    input: Dict[str, Any] = field(default_factory=dict)
    priority: TaskPriority = TaskPriority.NORMAL
    target_agent: str = ""
    source_agent: str = ""
    callback_url: Optional[str] = None
    deadline: Optional[int] = None
    budget: Optional[float] = None

@dataclass
class TaskResponse:
    task_id: str
    status: TaskStatus
    output: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    cost: Optional[float] = None
    completed_at: Optional[int] = None

@dataclass 
class DiscoveryQuery:
    capabilities: Optional[List[str]] = None
    min_reliability: Optional[float] = None
    protocol: str = "any"
    max_results: int = 10

class A2ARelayClient:
    """Python client for A2A Relay Gateway"""
    
    def __init__(
        self,
        gateway_url: str,
        agent_id: str,
        agent_secret: Optional[str] = None,
        timeout: int = 30000
    ):
        self.gateway_url = gateway_url.rstrip('/')
        self.agent_id = agent_id
        self.agent_secret = agent_secret or ""
        self.timeout = timeout / 1000  # Convert to seconds
        self._agent_info: Optional[AgentInfo] = None
        self._event_listeners: Dict[str, List[Callable]] = {}
    
    def register(self, name: str, capabilities: List[str], 
                 protocol: str = "a2a", version: str = "1.0",
                 metadata: Optional[Dict[str, Any]] = None) -> None:
        """Register this agent with the relay gateway"""
        self._agent_info = AgentInfo(
            agent_id=self.agent_id,
            name=name,
            capabilities=capabilities,
            protocol=protocol,
            version=version,
            metadata=metadata
        )
        
        self._send_message({
            "type": "register",
            "id": str(uuid.uuid4()),
            "timestamp": int(time.time() * 1000),
            "payload": {
                "agent": self._agent_info.__dict__,
                "authToken": self.agent_secret
            }
        })
        
        print(f"[A2A Relay] Agent {self.agent_id} registered successfully")
    
    def deregister(self) -> None:
        """Deregister this agent from the relay"""
        if not self._agent_info:
            raise ValueError("Agent not registered")
        
        self._send_message({
            "type": "deregister",
            "id": str(uuid.uuid4()),
            "timestamp": int(time.time() * 1000),
            "payload": {"agentId": self.agent_id}
        })
        
        self._agent_info = None
        print(f"[A2A Relay] Agent {self.agent_id} deregistered")
    
    def discover(self, query: DiscoveryQuery) -> List[AgentInfo]:
        """Discover agents matching criteria"""
        response = self._send_message({
            "type": "discover",
            "id": str(uuid.uuid4()),
            "timestamp": int(time.time() * 1000),
            "payload": {
                "query": query.__dict__,
                "requesterInfo": {
                    "agentId": self.agent_id,
                    "name": self._agent_info.name if self._agent_info else "Unknown"
                }
            }
        }, expect_response=True)
        
        agents_data = response.get("payload", {}).get("agents", [])
        return [AgentInfo(**agent) for agent in agents_data]
    
    def send_task(self, task: TaskRequest) -> TaskResponse:
        """Send a task to a target agent"""
        task.source_agent = self.agent_id
        
        response = self._send_message({
            "type": "task_request",
            "id": str(uuid.uuid4()),
            "timestamp": int(time.time() * 1000),
            "payload": {
                "id": task.task_id,
                "type": task.type,
                "input": task.input,
                "priority": task.priority.value,
                "targetAgent": task.target_agent,
                "sourceAgent": task.source_agent,
                "callbackUrl": task.callback_url,
                "deadline": task.deadline,
                "budget": task.budget
            }
        }, expect_response=True)
        
        payload = response.get("payload", {})
        return TaskResponse(
            task_id=payload.get("taskId", task.task_id),
            status=TaskStatus(payload.get("status", "pending")),
            output=payload.get("output"),
            error=payload.get("error"),
            cost=payload.get("cost"),
            completed_at=payload.get("completedAt")
        )
    
    def heartbeat(self) -> None:
        """Send heartbeat to maintain registration"""
        self._send_message({
            "type": "heartbeat",
            "id": str(uuid.uuid4()),
            "timestamp": int(time.time() * 1000),
            "payload": {"agentId": self.agent_id}
        })
    
    def on(self, event: str, callback: Callable) -> None:
        """Subscribe to registry events"""
        if event not in self._event_listeners:
            self._event_listeners[event] = []
        self._event_listeners[event].append(callback)
    
    def off(self, event: str, callback: Callable) -> None:
        """Unsubscribe from registry events"""
        if event in self._event_listeners:
            self._event_listeners[event].remove(callback)
    
    def get_agent_info(self) -> Optional[AgentInfo]:
        """Get current agent info"""
        return self._agent_info
    
    def _send_message(self, message: Dict[str, Any], 
                      expect_response: bool = False) -> Dict[str, Any]:
        """Internal method to send messages to gateway"""
        url = f"{self.gateway_url}/api/v1/messages"
        
        headers = {
            "Content-Type": "application/json",
            "X-Agent-ID": self.agent_id
        }
        
        if self.agent_secret:
            headers["Authorization"] = f"Bearer {self.agent_secret}"
        
        try:
            response = requests.post(
                url,
                json=message,
                headers=headers,
                timeout=self.timeout
            )
            response.raise_for_status()
            
            if expect_response:
                return response.json()
            
            return message
            
        except requests.RequestException as e:
            raise RuntimeError(f"Failed to send message: {e}")


# Example usage
if __name__ == "__main__":
    client = A2ARelayClient(
        gateway_url="http://localhost:8080",
        agent_id="python-agent-001"
    )
    
    # Register
    client.register(
        name="Python Research Agent",
        capabilities=["web-search", "data-analysis"]
    )
    
    # Discover agents
    agents = client.discover(DiscoveryQuery(
        capabilities=["data-analysis"],
        min_reliability=0.8
    ))
    print(f"Found {len(agents)} matching agents")
    
    # Send task
    task = TaskRequest(
        type="analyze-data",
        input={"dataset": "sales-2024"},
        priority=TaskPriority.NORMAL,
        target_agent="analyzer-agent-001"
    )
    
    response = client.send_task(task)
    print(f"Task status: {response.status.value}")
