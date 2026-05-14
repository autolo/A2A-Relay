// Example: Multi-Agent GitHub Analysis Pipeline
// Demonstrates how A2A Relay enables cross-platform agent collaboration

import { A2ARelayClient } from '@a2a-relay/sdk';

// Initialize clients for different agents
const researchAgent = new A2ARelayClient({
  gatewayUrl: 'http://localhost:8080',
  agentId: 'research-agent-001'
});

const analysisAgent = new A2ARelayClient({
  gatewayUrl: 'http://localhost:8080',
  agentId: 'analysis-agent-001'
});

const reportAgent = new A2ARelayClient({
  gatewayUrl: 'http://localhost:8080',
  agentId: 'report-agent-001'
});

async function setupAgents() {
  // Register all agents with their capabilities
  await researchAgent.register({
    name: 'GitHub Research Agent',
    capabilities: ['github-api', 'web-search', 'data-collection'],
    protocol: 'a2a'
  });

  await analysisAgent.register({
    name: 'Data Analysis Agent',
    capabilities: ['data-analysis', 'trend-detection', 'visualization'],
    protocol: 'a2a'
  });

  await reportAgent.register({
    name: 'Report Generation Agent',
    capabilities: ['report-generation', 'markdown', 'email'],
    protocol: 'a2a'
  });

  console.log('All agents registered');
}

async function runAnalysisPipeline(query: string) {
  console.log(`Starting analysis pipeline for: ${query}`);

  // Step 1: Discover available agents
  const agents = await researchAgent.discover({
    capabilities: ['data-analysis', 'report-generation'],
    minReliability: 0.8
  });

  console.log(`Found ${agents.length} capable agents`);

  // Step 2: Send research task
  const researchTask = await researchAgent.sendTask({
    type: 'github-trending-research',
    input: {
      query,
      timeframe: 'daily',
      language: 'typescript',
      minStars: 100
    },
    targetAgent: 'research-agent-001',
    priority: 'high',
    budget: 500
  });

  console.log(`Research task ${researchTask.taskId} status: ${researchTask.status}`);

  // Step 3: Send analysis task with research results
  const analysisTask = await analysisAgent.sendTask({
    type: 'trend-analysis',
    input: {
      researchData: researchTask.output,
      analysisType: 'correlation',
      includeVisuals: true
    },
    targetAgent: 'analysis-agent-001',
    priority: 'normal',
    budget: 300
  });

  console.log(`Analysis task ${analysisTask.taskId} status: ${analysisTask.status}`);

  // Step 4: Generate report
  const reportTask = await reportAgent.sendTask({
    type: 'markdown-report',
    input: {
      title: `GitHub Trends Analysis: ${query}`,
      sections: [
        'executive-summary',
        'key-findings',
        'trending-projects',
        'recommendations'
      ],
      data: {
        research: researchTask.output,
        analysis: analysisTask.output
      }
    },
    targetAgent: 'report-agent-001',
    priority: 'normal',
    budget: 200
  });

  console.log(`Report generated: ${reportTask.output?.reportUrl}`);
  return reportTask.output;
}

// Example: Parallel task execution
async function parallelResearch(topics: string[]) {
  console.log(`Starting parallel research for ${topics.length} topics`);

  const tasks = topics.map(topic =>
    researchAgent.sendTask({
      type: 'github-research',
      input: { topic },
      targetAgent: 'research-agent-001',
      priority: 'normal'
    })
  );

  // Wait for all tasks to complete
  const results = await Promise.all(tasks);
  
  console.log(`Completed ${results.length} research tasks`);
  return results;
}

// Run the pipeline
if (require.main === module) {
  setupAgents()
    .then(() => runAnalysisPipeline('AI Agent Framework'))
    .then(report => console.log('Final report:', report))
    .catch(console.error);
}

export { setupAgents, runAnalysisPipeline, parallelResearch };
