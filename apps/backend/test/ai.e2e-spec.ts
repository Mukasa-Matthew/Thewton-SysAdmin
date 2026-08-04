import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';

const ADMIN = {
  username: 'ai-admin',
  email: 'ai@thewton.example',
  password: 'a-very-secure-password-1!',
};

interface CapturedChat {
  messages: { role: string; content: string }[];
}

function startMockOpenAiServer(): Promise<{
  server: Server;
  baseUrl: string;
  captured: CapturedChat[];
}> {
  const captured: CapturedChat[] = [];

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = req.url ?? '';

    if (req.method === 'GET' && url.startsWith('/v1/models')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: [{ id: 'mock-model' }] }));
      return;
    }

    if (req.method === 'POST' && url.startsWith('/v1/chat/completions')) {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }

      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as CapturedChat;
      captured.push(body);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: 'CPU pressure on the host',
                  explanation:
                    'Recent metrics show elevated CPU. Topology shows containers running on the host.',
                  likelyCause: 'Sustained process load',
                  recommendedActions: ['Inspect top processes', 'Review recent deploys'],
                }),
              },
            },
          ],
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        throw new Error('Failed to bind mock AI server');
      }

      resolve({
        server,
        baseUrl: `http://127.0.0.1:${address.port}/v1`,
        captured,
      });
    });
  });
}

describe('AI Orchestrator (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let orgId: string;
  let serverId: string;
  let alertId: string;
  let mock: Awaited<ReturnType<typeof startMockOpenAiServer>>;

  const authed = () => ({ Authorization: `Bearer ${accessToken}` });

  beforeAll(async () => {
    mock = await startMockOpenAiServer();

    const prisma = new PrismaClient();
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE automation_execution_logs, automation_rollback_snapshots, automation_actions,
        knowledge_base_entries, incidents, incident_patterns,
        alerts, infra_edges, infra_nodes, discovery_sources,
        server_tags, servers, server_groups, tags, ssh_keys,
        audit_logs, refresh_tokens, role_permissions, permissions, users, roles,
        ai_provider_configs, notification_channels, system_settings, organizations CASCADE
    `);
    await prisma.$disconnect();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    const setup = await request(app.getHttpServer())
      .post('/setup/complete')
      .send({ organization: { name: 'AI Org' }, admin: ADMIN })
      .expect(201);

    orgId = setup.body.organizationId;

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: ADMIN.email, password: ADMIN.password })
      .expect(200);

    accessToken = login.body.accessToken;

    const server = await request(app.getHttpServer())
      .post('/servers')
      .set(authed())
      .send({ name: 'web-1', hostname: 'web-1', nodeExporterPort: 9100 })
      .expect(201);

    serverId = server.body.id;

    const prismaAlert = new PrismaClient();
    const alert = await prismaAlert.alert.create({
      data: {
        orgId,
        serverId,
        fingerprint: 'ai-e2e-fp',
        name: 'HighCpuUsage',
        severity: 'warning',
        status: 'FIRING',
        startsAt: new Date('2026-08-04T12:00:00Z'),
        summary: 'High CPU on web-1',
        description: 'CPU usage has been above 90%.',
        labels: {
          alertname: 'HighCpuUsage',
          server_id: serverId,
          org_id: orgId,
          instance: 'web-1:9100',
        },
      },
    });
    alertId = alert.id;
    await prismaAlert.$disconnect();
  });

  afterAll(async () => {
    await app.close();
    await new Promise<void>((resolve, reject) => {
      mock.server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  it('creates a provider, redacts secrets, and tests the connection', async () => {
    const created = await request(app.getHttpServer())
      .post('/ai/providers')
      .set(authed())
      .send({
        type: 'CUSTOM',
        name: 'Mock OpenAI',
        isDefault: true,
        config: {
          baseUrl: mock.baseUrl,
          apiKey: 'super-secret-key',
          model: 'mock-model',
        },
      })
      .expect(201);

    expect(created.body.id).toEqual(expect.any(String));
    expect(created.body.isDefault).toBe(true);
    expect(created.body.config.apiKey).toBe('••••••••');
    expect(created.body.config.baseUrl).toBe(mock.baseUrl);

    const listed = await request(app.getHttpServer())
      .get('/ai/providers')
      .set(authed())
      .expect(200);

    expect(listed.body).toHaveLength(1);
    expect(listed.body[0].config.apiKey).toBe('••••••••');

    const test = await request(app.getHttpServer())
      .post('/ai/providers/test')
      .set(authed())
      .send({ id: created.body.id })
      .expect(201);

    expect(test.body.status).toBe('online');

    const health = await request(app.getHttpServer())
      .get('/ai/providers/health')
      .set(authed())
      .expect(200);

    expect(health.body.status).toBe('online');
    expect(health.body.providerId).toBe(created.body.id);
  });

  it('explains an alert using assembled context through the configured provider', async () => {
    mock.captured.length = 0;

    const response = await request(app.getHttpServer())
      .post(`/ai/explain/alert/${alertId}`)
      .set(authed())
      .expect(201);

    expect(response.body.summary).toBe('CPU pressure on the host');
    expect(response.body.likelyCause).toBe('Sustained process load');
    expect(response.body.recommendedActions).toEqual([
      'Inspect top processes',
      'Review recent deploys',
    ]);
    expect(response.body.provider.name).toBe('Mock OpenAI');
    expect(response.body.provider.type).toBe('CUSTOM');
    expect(response.body.alertId).toBe(alertId);
    expect(response.body.incidentId).toEqual(expect.any(String));
    expect(response.body.confidence.score).toEqual(expect.any(Number));
    expect(response.body.relatedIncidents).toEqual(expect.any(Array));

    expect(mock.captured).toHaveLength(1);
    const userMessage = mock.captured[0].messages.find((message) => message.role === 'user');
    expect(userMessage?.content).toMatch(/HighCpuUsage/);
    expect(userMessage?.content).toMatch(/web-1/);
  });

  it('returns 503 when explaining without any provider', async () => {
    const listed = await request(app.getHttpServer())
      .get('/ai/providers')
      .set(authed())
      .expect(200);

    for (const provider of listed.body as { id: string }[]) {
      await request(app.getHttpServer())
        .delete(`/ai/providers/${provider.id}`)
        .set(authed())
        .expect(204);
    }

    await request(app.getHttpServer())
      .post(`/ai/explain/alert/${alertId}`)
      .set(authed())
      .expect(503);
  });
});
