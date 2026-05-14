// A2A Relay - SDK Unit Tests

import { A2ARelayClient } from '../src/core/client';
import type { AgentInfo, DiscoveryQuery } from '../src/core/types';

// Mock fetch
global.fetch = jest.fn();

describe('A2ARelayClient', () => {
  let client: A2ARelayClient;
  const mockFetch = fetch as jest.Mock;

  beforeEach(() => {
    client = new A2ARelayClient({
      gatewayUrl: 'http://localhost:8080',
      agentId: 'test-agent-001'
    });
    mockFetch.mockReset();
  });

  describe('register', () => {
    it('should register agent successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true })
      });

      await client.register({
        name: 'Test Agent',
        capabilities: ['test-capability'],
        protocol: 'a2a'
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/v1/messages',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'X-Agent-ID': 'test-agent-001'
          })
        })
      );
    });
  });

  describe('discover', () => {
    it('should discover agents matching query', async () => {
      const mockAgents: AgentInfo[] = [
        {
          agentId: 'agent-001',
          name: 'Analysis Agent',
          capabilities: ['data-analysis'],
          protocol: 'a2a',
          version: '1.0',
          reliability: 0.95,
          registeredAt: Date.now(),
          lastSeenAt: Date.now()
        }
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          type: 'discover_response',
          payload: { agents: mockAgents }
        })
      });

      const query: DiscoveryQuery = {
        capabilities: ['data-analysis'],
        minReliability: 0.8
      };

      const agents = await client.discover(query);
      
      expect(agents).toEqual(mockAgents);
    });
  });

  describe('sendTask', () => {
    it('should send task to target agent', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          type: 'task_response',
          payload: {
            taskId: 'task-001',
            status: 'completed',
            output: { result: 'success' }
          }
        })
      });

      const response = await client.sendTask({
        type: 'analyze-data',
        input: { dataset: 'test' },
        targetAgent: 'analyzer-agent',
        priority: 'normal'
      });

      expect(response.status).toBe('completed');
      expect(response.output).toEqual({ result: 'success' });
    });
  });
});
