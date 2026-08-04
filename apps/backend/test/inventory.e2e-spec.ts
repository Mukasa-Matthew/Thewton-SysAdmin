import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { parseDetectOutput } from '../src/inventory/ssh-check.service';

const ADMIN = {
  username: 'inventory-admin',
  email: 'inventory@thewton.example',
  password: 'a-very-secure-password-1!',
};

describe('parseDetectOutput', () => {
  it('extracts OS metadata from os-release and uname output', () => {
    const output = [
      'NAME="Ubuntu"',
      'VERSION_ID="24.04"',
      'PRETTY_NAME="Ubuntu 24.04.1 LTS"',
      '---AINA---',
      '6.8.0-45-generic',
      'x86_64',
      '',
    ].join('\n');

    expect(parseDetectOutput(output)).toEqual({
      osName: 'Ubuntu',
      osVersion: '24.04',
      kernel: '6.8.0-45-generic',
      arch: 'x86_64',
    });
  });

  it('handles missing os-release gracefully', () => {
    const output = '---AINA---\n5.15.0\naarch64\n';

    expect(parseDetectOutput(output)).toEqual({
      osName: null,
      osVersion: null,
      kernel: '5.15.0',
      arch: 'aarch64',
    });
  });
});

describe('Infrastructure inventory (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let orgId: string;

  let sshKeyId: string;
  let groupId: string;
  let tagId: string;
  let serverId: string;

  const authed = () => ({ Authorization: `Bearer ${accessToken}` });

  beforeAll(async () => {
    const prisma = new PrismaClient();
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE automation_execution_logs, automation_rollback_snapshots, automation_actions,
        knowledge_base_entries, incidents, incident_patterns,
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
      .send({ organization: { name: 'Inventory Org' }, admin: ADMIN })
      .expect(201);

    orgId = setup.body.organizationId;

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: ADMIN.email, password: ADMIN.password })
      .expect(200);

    accessToken = login.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('generates an SSH keypair and never exposes the private key', async () => {
    const response = await request(app.getHttpServer())
      .post('/ssh-keys')
      .set(authed())
      .send({ name: 'aina-agentless' })
      .expect(201);

    expect(response.body.publicKey).toMatch(/^ssh-ed25519 /);
    expect(response.body.fingerprint).toMatch(/^SHA256:/);
    expect(JSON.stringify(response.body)).not.toContain('PRIVATE KEY');
    expect(response.body.encryptedPrivateKey).toBeUndefined();

    sshKeyId = response.body.id;
  });

  it('rejects an invalid pasted private key', async () => {
    await request(app.getHttpServer())
      .post('/ssh-keys')
      .set(authed())
      .send({ name: 'bad-key', privateKey: 'not-a-real-key' })
      .expect(400);
  });

  it('creates server groups and tags', async () => {
    const group = await request(app.getHttpServer())
      .post('/server-groups')
      .set(authed())
      .send({ name: 'Production', description: 'Customer-facing servers' })
      .expect(201);

    groupId = group.body.id;

    const tag = await request(app.getHttpServer())
      .post('/tags')
      .set(authed())
      .send({ name: 'database', color: '#2563eb' })
      .expect(201);

    tagId = tag.body.id;
  });

  it('creates a server with group, key, and tags', async () => {
    const response = await request(app.getHttpServer())
      .post('/servers')
      .set(authed())
      .send({
        name: 'db-01',
        hostname: '10.0.0.20',
        port: 22,
        sshUsername: 'aina',
        description: 'Primary Postgres',
        groupId,
        sshKeyId,
        tagIds: [tagId],
      })
      .expect(201);

    expect(response.body.status).toBe('UNKNOWN');
    expect(response.body.group.name).toBe('Production');
    expect(response.body.sshKey).toEqual({
      id: sshKeyId,
      name: 'aina-agentless',
      fingerprint: expect.stringMatching(/^SHA256:/),
    });
    expect(response.body.tags).toEqual([expect.objectContaining({ name: 'database' })]);

    serverId = response.body.id;
  });

  it('rejects a server that references another org or unknown group', async () => {
    await request(app.getHttpServer())
      .post('/servers')
      .set(authed())
      .send({
        name: 'bad-ref',
        hostname: 'example.internal',
        groupId: '00000000-0000-0000-0000-000000000000',
      })
      .expect(400);
  });

  it('lists servers with their metadata', async () => {
    const response = await request(app.getHttpServer()).get('/servers').set(authed()).expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].name).toBe('db-01');
    expect(response.body[0].hostname).toBe('10.0.0.20');
  });

  it('updates a server and replaces its tags', async () => {
    const webTag = await request(app.getHttpServer())
      .post('/tags')
      .set(authed())
      .send({ name: 'web' })
      .expect(201);

    const response = await request(app.getHttpServer())
      .patch(`/servers/${serverId}`)
      .set(authed())
      .send({ description: 'Primary Postgres 17', tagIds: [webTag.body.id] })
      .expect(200);

    expect(response.body.description).toBe('Primary Postgres 17');
    expect(response.body.tags).toEqual([expect.objectContaining({ name: 'web' })]);
  });

  it('marks the server unreachable when the SSH check fails', async () => {
    // Point the server at a port that immediately refuses connections.
    await request(app.getHttpServer())
      .patch(`/servers/${serverId}`)
      .set(authed())
      .send({ hostname: '127.0.0.1', port: 1 })
      .expect(200);

    const response = await request(app.getHttpServer())
      .post(`/servers/${serverId}/check`)
      .set(authed())
      .expect(201);

    expect(response.body.reachable).toBe(false);
    expect(response.body.server.status).toBe('UNREACHABLE');
    expect(response.body.server.lastCheckedAt).toEqual(expect.any(String));
  }, 15000);

  it('refuses to check a server without SSH credentials', async () => {
    const bare = await request(app.getHttpServer())
      .post('/servers')
      .set(authed())
      .send({ name: 'bare-server', hostname: '10.0.0.99' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/servers/${bare.body.id}/check`)
      .set(authed())
      .expect(400);
  });

  it('allows read but forbids writes for servers.read-only users', async () => {
    const jwtService = app.get(JwtService);
    const viewerToken = await jwtService.signAsync({
      sub: '00000000-0000-0000-0000-000000000001',
      orgId,
      username: 'viewer',
      isSuperAdmin: false,
      permissions: ['servers.read'],
    });

    await request(app.getHttpServer())
      .get('/servers')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/servers')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'nope', hostname: 'nope.internal' })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/servers/${serverId}`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(403);
  });

  it('writes inventory actions to the audit log', async () => {
    const response = await request(app.getHttpServer())
      .get('/audit-logs')
      .set(authed())
      .expect(200);

    const actions = response.body.map((entry: { action: string }) => entry.action);
    expect(actions).toContain('sshkey.created');
    expect(actions).toContain('server.created');
    expect(actions).toContain('server.updated');
  });

  it('deletes servers, groups, tags, and keys', async () => {
    await request(app.getHttpServer()).delete(`/servers/${serverId}`).set(authed()).expect(204);
    await request(app.getHttpServer()).delete(`/server-groups/${groupId}`).set(authed()).expect(204);
    await request(app.getHttpServer()).delete(`/tags/${tagId}`).set(authed()).expect(204);
    await request(app.getHttpServer()).delete(`/ssh-keys/${sshKeyId}`).set(authed()).expect(204);

    const servers = await request(app.getHttpServer()).get('/servers').set(authed()).expect(200);
    expect(servers.body.map((s: { name: string }) => s.name)).toEqual(['bare-server']);
  });
});
