import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import {
  SshExecutorService,
  type SshConnection,
  type SshExecResult,
} from '../src/automation/ssh-executor.service';

const ADMIN = {
  username: 'automation-admin',
  email: 'automation@thewton.example',
  password: 'a-very-secure-password-1!',
};

class StubSshExecutor {
  readonly commands: string[] = [];

  run(_connection: SshConnection, command: string): Promise<SshExecResult> {
    this.commands.push(command);

    if (command.startsWith('systemctl show')) {
      return Promise.resolve({ exitCode: 0, stdout: 'active\n', stderr: '' });
    }

    if (command.startsWith('systemctl start') || command.startsWith('systemctl restart')) {
      return Promise.resolve({ exitCode: 0, stdout: '', stderr: '' });
    }

    if (command.startsWith('systemctl stop')) {
      return Promise.resolve({ exitCode: 0, stdout: '', stderr: '' });
    }

    return Promise.resolve({ exitCode: 0, stdout: 'ok\n', stderr: '' });
  }
}

describe('Automation (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let serverId: string;
  let stub: StubSshExecutor;

  const authed = () => ({ Authorization: `Bearer ${accessToken}` });

  beforeAll(async () => {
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

    stub = new StubSshExecutor();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(SshExecutorService)
      .useValue(stub)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    await request(app.getHttpServer())
      .post('/setup/complete')
      .send({ organization: { name: 'Automation Org' }, admin: ADMIN })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: ADMIN.email, password: ADMIN.password })
      .expect(200);

    accessToken = login.body.accessToken;

    const key = await request(app.getHttpServer())
      .post('/ssh-keys')
      .set(authed())
      .send({ name: 'auto-key' })
      .expect(201);

    const server = await request(app.getHttpServer())
      .post('/servers')
      .set(authed())
      .send({
        name: 'web-1',
        hostname: '127.0.0.1',
        sshUsername: 'root',
        sshKeyId: key.body.id,
      })
      .expect(201);

    serverId = server.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('propose → approve → execute → logs + snapshot → rollback', async () => {
    stub.commands.length = 0;

    const proposed = await request(app.getHttpServer())
      .post('/automation/actions')
      .set(authed())
      .send({
        serverId,
        type: 'RESTART_SERVICE',
        params: { unit: 'nginx' },
        title: 'Restart nginx',
        rationale: 'Service hung after deploy',
      })
      .expect(201);

    expect(proposed.body.status).toBe('PENDING_APPROVAL');
    const actionId = proposed.body.id as string;

    await request(app.getHttpServer())
      .post(`/automation/actions/${actionId}/execute`)
      .set(authed())
      .expect(400);

    const approved = await request(app.getHttpServer())
      .post(`/automation/actions/${actionId}/approve`)
      .set(authed())
      .expect(201);

    expect(approved.body.status).toBe('APPROVED');

    const executed = await request(app.getHttpServer())
      .post(`/automation/actions/${actionId}/execute`)
      .set(authed())
      .expect(201);

    expect(executed.body.status).toBe('SUCCEEDED');
    expect(executed.body.snapshot.snapshot).toMatchObject({
      unit: 'nginx',
      activeState: 'active',
    });
    expect(stub.commands).toEqual(
      expect.arrayContaining([
        'systemctl show nginx -p ActiveState --value',
        'systemctl restart nginx',
      ]),
    );

    const logs = await request(app.getHttpServer())
      .get(`/automation/actions/${actionId}/logs`)
      .set(authed())
      .expect(200);

    expect(logs.body.map((entry: { phase: string }) => entry.phase)).toEqual([
      'PRECHECK',
      'EXECUTE',
    ]);

    const rolled = await request(app.getHttpServer())
      .post(`/automation/actions/${actionId}/rollback`)
      .set(authed())
      .expect(201);

    expect(rolled.body.status).toBe('ROLLED_BACK');
    expect(stub.commands).toContain('systemctl start nginx');
  });

  it('reject path never executes SSH', async () => {
    stub.commands.length = 0;

    const proposed = await request(app.getHttpServer())
      .post('/automation/actions')
      .set(authed())
      .send({
        serverId,
        type: 'RESTART_SERVICE',
        params: { unit: 'redis' },
        title: 'Restart redis',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/automation/actions/${proposed.body.id}/reject`)
      .set(authed())
      .expect(201);

    await request(app.getHttpServer())
      .post(`/automation/actions/${proposed.body.id}/execute`)
      .set(authed())
      .expect(400);

    expect(stub.commands).toHaveLength(0);
  });

  it('lists actions and filters by status', async () => {
    const pending = await request(app.getHttpServer())
      .get('/automation/actions?status=PENDING_APPROVAL')
      .set(authed())
      .expect(200);

    expect(Array.isArray(pending.body)).toBe(true);

    const all = await request(app.getHttpServer())
      .get('/automation/actions')
      .set(authed())
      .expect(200);

    expect(all.body.length).toBeGreaterThanOrEqual(2);
  });
});
