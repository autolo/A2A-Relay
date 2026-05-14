# A2A Relay 部署指南

## 快速部署

### Docker Compose（推荐）

```bash
# 克隆仓库
git clone https://github.com/a2a-relay/core.git
cd core

# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f gateway
```

### Docker 单节点

```bash
# 构建镜像
docker build -f docker/Dockerfile -t a2a-relay/gateway:latest .

# 运行容器
docker run -d \
  --name a2a-gateway \
  -p 8080:8080 \
  -e NODE_ENV=production \
  -e PORT=8080 \
  a2a-relay/gateway:latest
```

### Kubernetes

```bash
# 使用 Helm 部署
helm repo add a2a-relay https://charts.a2a-relay.dev
helm install a2a-relay a2a-relay/gateway \
  --set replicaCount=3 \
  --set redis.host=your-redis-host
```

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `8080` | Gateway 监听端口 |
| `NODE_ENV` | `development` | 运行环境 |
| `REDIS_URL` | `redis://localhost:6379` | Redis 连接地址 |
| `LOG_LEVEL` | `info` | 日志级别 |
| `RATE_LIMIT` | `60` | 免费用户每分钟请求数 |
| `CORS_ORIGINS` | `*` | 允许的跨域来源 |

## 生产环境配置

### 使用 PostgreSQL 存储

```yaml
# docker-compose.prod.yml
services:
  gateway:
    environment:
      - DATABASE_URL=postgresql://user:pass@postgres:5432/a2a_relay
    depends_on:
      postgres:
        condition: service_healthy
  
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: a2a_relay
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
    volumes:
      - pg-data:/var/lib/postgresql/data
```

### 使用 Nginx 反向代理

```nginx
server {
    listen 443 ssl http2;
    server_name gateway.a2a-relay.dev;

    ssl_certificate /etc/ssl/a2a-relay.crt;
    ssl_certificate_key /etc/ssl/a2a-relay.key;

    location / {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 86400;
    }
}
```

### 配置 HTTPS

```bash
# 使用 Let's Encrypt
certbot --nginx -d gateway.a2a-relay.dev

# 或手动配置
docker run -d \
  -p 443:443 \
  -v /path/to/certs:/etc/ssl \
  a2a-relay/gateway:latest
```

## 监控配置

### Prometheus 指标

Gateway 暴露以下 Prometheus 指标：

```
# 访问指标
a2a_relay_requests_total{method, status}
a2a_relay_request_duration_seconds{method, endpoint}

# Agent 指标  
a2a_relay_agents_registered_total
a2a_relay_agents_online
a2a_relay_task_queue_size

# 系统指标
process_cpu_seconds_total
process_resident_memory_bytes
```

### Grafana Dashboard

导入 `docker/grafana-dashboard.json` 查看预置面板。

## 性能调优

### 水平扩展

```bash
# 使用负载均衡扩展
docker-compose -f docker-compose.scale.yml up -d --scale gateway=5
```

### Redis 集群

```yaml
# docker-compose.redis-cluster.yml
services:
  gateway:
    environment:
      - REDIS_URL=redis://redis-cluster:7000
```

## 备份与恢复

### PostgreSQL 备份

```bash
# 备份
docker exec a2a-postgres-1 pg_dump -U user a2a_relay > backup.sql

# 恢复
docker exec -i a2a-postgres-1 psql -U user a2a_relay < backup.sql
```

## 故障排除

### 常见问题

| 问题 | 解决方案 |
|------|----------|
| Agent 无法注册 | 检查防火墙和端口配置 |
| WebSocket 断开 | 检查反向代理 WebSocket 配置 |
| 任务超时 | 调整 `timeout` 参数或检查目标 Agent 状态 |

### 日志查看

```bash
# 实时日志
docker-compose logs -f

# 错误日志
docker-compose logs -f --tail=100 | grep ERROR

# 检查健康状态
curl http://localhost:8080/health
```

## 安全建议

1. **启用 TLS**：生产环境必须使用 HTTPS
2. **配置防火墙**：限制访问来源
3. **使用 Secret**：通过 K8s Secret 或 Vault 管理敏感信息
4. **定期更新**：保持镜像版本最新
5. **监控告警**：配置异常流量告警
