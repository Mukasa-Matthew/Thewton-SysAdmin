import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';

const ADMIN = {
  username: 'monitoring-admin',
  email: 'monitoring@thewton.example',
  password: 'a-very-secure-password-1!',
};

function alertmanagerPayload(overrides: {
  status: 'firing' | 'resolved';
  fingerprint: string;
  startsAt: string;
  serverId: string;
  orgId: string;
  endsAt?: string;
}) {
  return {
    alerts: [
      {
        status: overrides.status,
        labels: {
          alertname: 'InstanceDown',
          severity: 'critical',
          instance: '10.0.0.20:9100',
          server_id: overrides.serverId,
          server_name: 'db-01',
          org_id: overrides.orgId,
        },
        annotations: {
          summary: 'db-01 is not exposing metrics',
          description: 'Prometheus has been unable to scrape 10.0.0.20:9100.',
        },
        startsAt: overrides.startsAt,
        endsAt: overrides.endsAt ?? '0001-01-01T00:00:00Z',
        fingerprint: overrides.fingerprint,
      },
    ],
  };
}

describe('Monitoring platform (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let orgId: string;
  let serverId: string;

  const authed = () => ({ Authorization: `Bearer ${accessToken}` });
  const STARTS_AT = '2026-08-04T10:00:00Z';

  beforeAll(async () => {
    const prisma = new PrismaClient();
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE automation_execution_logs, automation_rollback_snapshots, automation_actions,
        knowledge_base_entries, incidents, incident_patterns,
        alerts, server_tags, servers, server_groups, tags, ssh_keys,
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
      .send({ organization: { name: 'Monitoring Org' }, admin: ADMIN })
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
      .send({ name: 'db-01', hostname: '10.0.0.20', nodeExporterPort: 9200 })
      .expect(201);

    serverId = server.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('exposes registered servers as Prometheus service discovery targets', async () => {
    const response = await request(app.getHttpServer()).get('/metrics/sd').expect(200);

    expect(response.body).toEqual([
      {
        targets: ['10.0.0.20:9200'],
        labels: { server_id: serverId, server_name: 'db-01', org_id: orgId },
      },
    ]);
  });

  it('omits servers with monitoring disabled from service discovery', async () => {
    await request(app.getHttpServer())
      .patch(`/servers/${serverId}`)
      .set(authed())
      .send({ monitoringEnabled: false })
      .expect(200);

    const response = await request(app.getHttpServer()).get('/metrics/sd').expect(200);
    expect(response.body).toEqual([]);

    await request(app.getHttpServer())
      .patch(`/servers/${serverId}`)
      .set(authed())
      .send({ monitoringEnabled: true })
      .expect(200);
  });

  it('ingests firing alerts from the Alertmanager webhook', async () => {
    await request(app.getHttpServer())
      .post('/alerts/webhook')
      .send(alertmanagerPayload({ status: 'firing', fingerprint: 'fp-1', startsAt: STARTS_AT, serverId, orgId }))
      .expect(200, { ingested: 1 });

    const response = await request(app.getHttpServer()).get('/alerts').set(authed()).expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({
      name: 'InstanceDown',
      severity: 'critical',
      status: 'FIRING',
      serverId,
      orgId,
      summary: 'db-01 is not exposing metrics',
    });
    expect(response.body[0].server.name).toBe('db-01');
  });

  it('marks the alert resolved when Alertmanager sends the resolution', async () => {
    await request(app.getHttpServer())
      .post('/alerts/webhook')
      .send(
        alertmanagerPayload({
          status: 'resolved',
          fingerprint: 'fp-1',
          startsAt: STARTS_AT,
          endsAt: '2026-08-04T10:30:00Z',
          serverId,
          orgId,
        }),
      )
      .expect(200, { ingested: 1 });

    const response = await request(app.getHttpServer())
      .get('/alerts?status=RESOLVED')
      .set(authed())
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].status).toBe('RESOLVED');
    expect(response.body[0].endsAt).not.toBeNull();

    const firing = await request(app.getHttpServer())
      .get('/alerts?status=FIRING')
      .set(authed())
      .expect(200);
    expect(firing.body).toHaveLength(0);
  });

  it('requires servers.read to list alerts', async () => {
    await request(app.getHttpServer()).get('/alerts').expect(401);

    const jwtService = app.get(JwtService);
    const noPermsToken = await jwtService.signAsync({
      sub: '00000000-0000-0000-0000-000000000002',
      orgId,
      username: 'no-perms',
      isSuperAdmin: false,
      permissions: [],
    });

    await request(app.getHttpServer())
      .get('/alerts')
      .set('Authorization', `Bearer ${noPermsToken}`)
      .expect(403);
  });

  it('returns 502 for metrics when Prometheus is unreachable', async () => {
    await request(app.getHttpServer())
      .get(`/servers/${serverId}/metrics?range=1h`)
      .set(authed())
      .expect(502);
  });

  it('returns 502 for logs when Loki is unreachable', async () => {
    await request(app.getHttpServer())
      .get(`/servers/${serverId}/logs`)
      .set(authed())
      .expect(502);
  });

  it('rejects the webhook when the token does not match', async () => {
    process.env.ALERTMANAGER_WEBHOOK_TOKEN = 'expected-token';

    try {
      await request(app.getHttpServer())
        .post('/alerts/webhook')
        .send(alertmanagerPayload({ status: 'firing', fingerprint: 'fp-2', startsAt: STARTS_AT, serverId, orgId }))
        .expect(401);

      await request(app.getHttpServer())
        .post('/alerts/webhook?token=expected-token')
        .send(alertmanagerPayload({ status: 'firing', fingerprint: 'fp-2', startsAt: STARTS_AT, serverId, orgId }))
        .expect(200);
    } finally {
      delete process.env.ALERTMANAGER_WEBHOOK_TOKEN;
    }
  });
});
