import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';

const ADMIN = {
  username: 'memory-admin',
  email: 'memory@thewton.example',
  password: 'a-very-secure-password-1!',
};

function startMockOpenAiServer(): Promise<{ server: Server; baseUrl: string; prompts: string[] }> {
  const prompts: string[] = [];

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

      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
        messages: { role: string; content: string }[];
      };
      const user = body.messages.find((message) => message.role === 'user');
      prompts.push(user?.content ?? '');

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: 'Recurring CPU spike during backup window',
                  explanation:
                    'History shows the same alert during backup windows. Confidence evidence cites prior incidents.',
                  likelyCause: 'Nightly backup job saturating CPU',
                  recommendedActions: ['Stagger backup jobs', 'Raise CPU quota during backups'],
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

      resolve({ server, baseUrl: `http://127.0.0.1:${address.port}/v1`, prompts });
    });
  });
}

describe('AI Memory (e2e)', () => {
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
      .send({ organization: { name: 'Memory Org' }, admin: ADMIN })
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
      .send({ name: 'backup-1', hostname: 'backup-1', nodeExporterPort: 9100 })
      .expect(201);

    serverId = server.body.id;

    await request(app.getHttpServer())
      .post('/ai/providers')
      .set(authed())
      .send({
        type: 'CUSTOM',
        name: 'Mock',
        isDefault: true,
        config: { baseUrl: mock.baseUrl, apiKey: 'k', model: 'mock-model' },
      })
      .expect(201);

    const prismaSeed = new PrismaClient();

    for (let index = 0; index < 4; index += 1) {
      await prismaSeed.incident.create({
        data: {
          orgId,
          serverId,
          alertType: 'HighCpuUsage',
          timeBucket: 'BACKUP_WINDOW',
          narrativeText: `High CPU on backup-1 during nightly backup window run ${index + 1}`,
          rootCause: 'Nightly backup job saturating CPU',
          recommendedFix: 'Stagger backup jobs',
          outcome: index === 3 ? 'FAILED' : 'RESOLVED',
          diagnosedAt: new Date(`2026-07-0${index + 1}T02:15:00Z`),
          resolvedAt: new Date(`2026-07-0${index + 1}T03:00:00Z`),
          confidenceScore: 0.7,
        },
      });
    }

    const alert = await prismaSeed.alert.create({
      data: {
        orgId,
        serverId,
        fingerprint: 'memory-e2e-fp',
        name: 'HighCpuUsage',
        severity: 'warning',
        status: 'FIRING',
        startsAt: new Date('2026-08-04T02:30:00Z'),
        summary: 'High CPU on backup-1',
        description: 'CPU usage has been above 90% during the backup window.',
        labels: {
          alertname: 'HighCpuUsage',
          server_id: serverId,
          org_id: orgId,
        },
      },
    });
    alertId = alert.id;
    await prismaSeed.$disconnect();
  });

  afterAll(async () => {
    await app.close();
    await new Promise<void>((resolve, reject) => {
      mock.server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  it('explains an alert with confidence and related incident history', async () => {
    mock.prompts.length = 0;

    const response = await request(app.getHttpServer())
      .post(`/ai/explain/alert/${alertId}`)
      .set(authed())
      .expect(201);

    expect(response.body.incidentId).toEqual(expect.any(String));
    expect(response.body.confidence.score).toBeGreaterThan(0.55);
    expect(response.body.confidence.evidence.priorIncidentCount).toBeGreaterThanOrEqual(3);
    expect(response.body.relatedIncidents.length).toBeGreaterThanOrEqual(3);
    expect(response.body.confidence.evidence.summary).toMatch(/happened/i);

    expect(mock.prompts[0]).toMatch(/Historical incidents/);
    expect(mock.prompts[0]).toMatch(/Confidence evidence/);
    expect(mock.prompts[0]).toMatch(/Nightly backup/);

    const listed = await request(app.getHttpServer())
      .get('/memory/incidents')
      .set(authed())
      .expect(200);

    expect(listed.body.some((row: { id: string }) => row.id === response.body.incidentId)).toBe(
      true,
    );

    const patterns = await request(app.getHttpServer())
      .get('/memory/patterns')
      .set(authed())
      .expect(200);

    expect(patterns.body.some((row: { alertType: string }) => row.alertType === 'HighCpuUsage')).toBe(
      true,
    );
  });

  it('approves a fix into the knowledge base and marks the incident resolved', async () => {
    const listed = await request(app.getHttpServer())
      .get('/memory/incidents?outcome=OPEN')
      .set(authed())
      .expect(200);

    const open = listed.body[0] as { id: string };
    expect(open?.id).toEqual(expect.any(String));

    const approved = await request(app.getHttpServer())
      .post(`/memory/incidents/${open.id}/approve`)
      .set(authed())
      .send({ notes: 'Confirmed backup contention; staggered the job.' })
      .expect(201);

    expect(approved.body.incident.outcome).toBe('RESOLVED');
    expect(approved.body.knowledge.title).toMatch(/Approved fix/);

    const knowledge = await request(app.getHttpServer())
      .get('/memory/knowledge')
      .set(authed())
      .expect(200);

    expect(knowledge.body.some((row: { id: string }) => row.id === approved.body.knowledge.id)).toBe(
      true,
    );

    const timeline = await request(app.getHttpServer())
      .get(`/memory/timeline/${serverId}`)
      .set(authed())
      .expect(200);

    expect(timeline.body.length).toBeGreaterThan(0);
    expect(
      timeline.body.some((event: { kind: string }) => event.kind === 'knowledge'),
    ).toBe(true);
  });
});
