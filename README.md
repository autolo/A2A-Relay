# A2A Relay - Agent间通信网关与发现服务

> 🚀 让不同平台的AI Agent能够互相发现、协商和协作的开源基础设施

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)](https://www.python.org/)

## 🌟 为什么需要 A2A Relay

当前的Agent生态是**碎片化的**：
- OpenClaw Agent ↔ Claude Agent ↔ 自建Agent = 无法互通
- 每个平台都有自己的私有协议
- Agent发现靠手动配置硬编码地址

**A2A Relay** 是A2A协议生态的"第一跳基础设施"，让Agent间协作开箱即用。

## 🎯 核心功能

| 功能 | 说明 |
|------|------|
| 🔍 **Agent Registry** | 去中心化Agent注册与发现，支持能力标签、版本管理 |
| 🌉 **Protocol Bridge** | A2A ↔ MCP协议双向桥接 |
| 🤝 **Negotiation Engine** | Agent间任务协商（能力匹配、成本协商、SLA确认） |
| 🔒 **Secure Relay** | 端到端加密通信 + 权限审计 + 速率限制 |
| 📊 **Observability** | 通信仪表盘 + 拓扑可视化 + 异常告警 |
| 💳 **x402 Payment** | 内置微支付通道，服务调用自动计费 |

## 📦 快速开始

### 安装

```bash
# TypeScript SDK
npm install @a2a-relay/sdk

# Python SDK
pip install a2a-relay
```

### 启动网关

```bash
# Docker 快速启动
docker run -p 8080:8080 a2a-relay/gateway:latest

# 或使用 npm
npx @a2a-relay/gateway
```

### Agent 注册

```typescript
import { A2ARelayClient } from '@a2a-relay/sdk';

const client = new A2ARelayClient({
  gatewayUrl: 'http://localhost:8080',
  agentId: 'my-agent-001'
});

// 注册Agent
await client.register({
  name: 'My Research Agent',
  capabilities: ['web-search', 'data-analysis', 'code-generation'],
  protocol: 'a2a',
  version: '1.0'
});

// 查找可用Agent
const agents = await client.discover({
  capabilities: ['data-analysis'],
  minReliability: 0.8
});
```

### 发送任务

```typescript
// 向目标Agent发送协作任务
const response = await client.sendTask({
  targetAgent: 'research-agent-001',
  task: {
    type: 'analyze-github-trending',
    input: { language: 'typescript', timeframe: 'daily' },
    priority: 'normal'
  },
  timeout: 30000
});
```

## 🏗 架构设计

```
┌─────────────────────────────────────────────────────────────┐
│                      A2A Relay Gateway                       │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │   Agent     │  │  Protocol   │  │    Negotiation      │ │
│  │   Registry  │  │   Bridge    │  │      Engine          │ │
│  │  (mDNS/DHT) │  │  (A2A↔MCP) │  │  (Task + Cost + SLA)│ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
│                                                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │   Secure    │  │   x402      │  │   Observability     │ │
│  │   Relay     │  │  Payment    │  │   (Logs + Metrics)  │ │
│  │  (TLS+Auth) │  │ (Micropay)  │  │   (Dashboard)       │ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## 📚 文档

- [协议规范](./docs/PROTOCOL.md)
- [API参考](./docs/API.md)
- [部署指南](./docs/DEPLOYMENT.md)
- [SDK使用指南](./docs/SDK.md)

## 🤝 为什么选择 A2A Relay

| 对比维度 | 现有方案 | A2A Relay |
|---------|---------|-----------|
| Agent发现 | 硬编码配置 | 去中心化自动发现 |
| 跨平台通信 | 私有协议互不相通 | A2A标准一次接入全网互通 |
| 安全协商 | 无标准各自实现 | OAuth2.1 + x402微支付 |
| 可观测性 | 黑盒难以追踪 | 完整日志+审计+性能指标 |

## 💰 商业模式

- **开源核心**：网关+发现+基础通信免费开源
- **托管服务**：云托管Relay（按通信量计费）
- **企业版**：SSO、审计合规、私有部署、SLA保障

## 🔮 路线图

- [ ] v0.1: 基础Agent注册与发现
- [ ] v0.3: A2A协议核心实现
- [ ] v0.5: Protocol Bridge (A2A ↔ MCP)
- [ ] v0.7: Negotiation Engine
- [ ] v0.9: x402 Payment集成
- [ ] v1.0: 企业特性 + 云托管

## 📄 License

MIT License - 详见 [LICENSE](LICENSE)

---

**加入A2A协议生态，成为Agent间通信基础设施的一部分。**
