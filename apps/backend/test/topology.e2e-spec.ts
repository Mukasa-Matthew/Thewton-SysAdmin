import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { parseDockerPs } from '../src/topology/docker-discovery.service';
import { proxmoxInventoryToNodes } from '../src/topology/proxmox-discovery.service';

const ADMIN = {
  username: 'topology-admin',
  email: 'topology@thewton.example',
  password: 'a-very-secure-password-1!',
};

describe('parseDockerPs', () => {
  it('parses one JSON object per line and skips noise', () => {
    const output = [
      'WARNING: some daemon warning',
      '{"ID":"abc123","Names":"aina-backend","Image":"aina/backend:latest","State":"running","Status":"Up 2 hours"}',
      '{"ID":"def456","Names":"postgres","Image":"timescale/timescaledb:latest-pg17","State":"running","Status":"Up 2 hours"}',
      'not-json',
      '',
    ].join('\n');

    const containers = parseDockerPs(output);

    expect(containers).toHaveLength(2);
    expect(containers[0]).toEqual({
      id: 'abc123',
      name: 'aina-backend',
      image: 'aina/backend:latest',
      state: 'running',
      status: 'Up 2 hours',
    });
  });

  it('returns an empty list when docker is not installed', () => {
    expect(parseDockerPs('')).toEqual([]);
    expect(parseDockerPs('sh: docker: not found\n')).toEqual([]);
  });
});

describe('proxmoxInventoryToNodes', () => {
  it('maps nodes and guests with stable external ids', () => {
    const result = proxmoxInventoryToNodes('src-1', {
      nodes: [{ node: 'pve1', status: 'online', maxcpu: 16, maxmem: 64 }],
      guests: [
        { node: 'pve1', kind: 'qemu', guest: { vmid: 100, name: 'web-vm', status: 'running' } },
        { node: 'pve1', kind: 'lxc', guest: { vmid: 200, status: 'stopped' } },
      ],
    });

    expect(result.hypervisors).toEqual([
      expect.objectContaining({ externalId: 'proxmox:src-1:node/pve1', name: 'pve1' }),
    ]);
    expect(result.guests).toEqual([
      expect.objectContaining({
        externalId: 'proxmox:src-1:qemu/100',
        name: 'web-vm',
        hypervisorExternalId: 'proxmox:src-1:node/pve1',
      }),
      expect.objectContaining({ externalId: 'proxmox:src-1:lxc/200', name: 'lxc-200' }),
    ]);
  });
});

describe('Topology and discovery (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let orgId: string;
  let serverId: string;
  let sourceId: string;

  const authed = () => ({ Authorization: `Bearer ${accessToken}` });

  beforeAll(async () => {
    const prisma = new PrismaClient();
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE automation_execution_logs, automation_rollback_snapshots, automation_actions,
        knowledge_base_entries, incidents, incident_patterns,
        infra_edges, infra_nodes, discovery_sources, alerts,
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
      .send({ organization: { name: 'Topology Org' }, admin: ADMIN })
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
      .send({ name: 'app-01', hostname: '10.0.0.30' })
      .expect(201);

    serverId = server.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('includes inventory servers as SERVER nodes in the topology', async () => {
    const response = await request(app.getHttpServer()).get('/topology').set(authed()).expect(200);

    expect(response.body.nodes).toEqual([
      expect.objectContaining({
        type: 'SERVER',
        name: 'app-01',
        externalId: `server:${serverId}`,
        serverId,
      }),
    ]);
    expect(response.body.edges).toEqual([]);
  });

  it('refuses docker discovery without SSH credentials', async () => {
    await request(app.getHttpServer())
      .post(`/servers/${serverId}/discover-docker`)
      .set(authed())
      .expect(400);
  });

  it('creates a discovery source without leaking the credentials', async () => {
    const response = await request(app.getHttpServer())
      .post('/discovery-sources')
      .set(authed())
      .send({
        name: 'lab-proxmox',
        type: 'PROXMOX',
        config: {
          host: 'http://127.0.0.1:59006',
          tokenId: 'aina@pam!discovery',
          tokenSecret: 'not-a-real-secret',
        },
      })
      .expect(201);

    expect(response.body.name).toBe('lab-proxmox');
    expect(JSON.stringify(response.body)).not.toContain('not-a-real-secret');

    sourceId = response.body.id;

    const list = await request(app.getHttpServer())
      .get('/discovery-sources')
      .set(authed())
      .expect(200);
    expect(JSON.stringify(list.body)).not.toContain('not-a-real-secret');
  });

  it('records a failed run when the source is unreachable', async () => {
    const response = await request(app.getHttpServer())
      .post(`/discovery-sources/${sourceId}/run`)
      .set(authed())
      .expect(201);

    expect(response.body.status).toMatch(/^error:/);

    const list = await request(app.getHttpServer())
      .get('/discovery-sources')
      .set(authed())
      .expect(200);
    expect(list.body[0].lastRunStatus).toMatch(/^error:/);
    expect(list.body[0].lastRunAt).toEqual(expect.any(String));
  });

  it('forbids discovery-source writes without servers.manage', async () => {
    const jwtService = app.get(JwtService);
    const viewerToken = await jwtService.signAsync({
      sub: '00000000-0000-0000-0000-000000000003',
      orgId,
      username: 'viewer',
      isSuperAdmin: false,
      permissions: ['servers.read'],
    });

    await request(app.getHttpServer())
      .get('/discovery-sources')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/discovery-sources')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        name: 'nope',
        type: 'PROXMOX',
        config: { host: 'http://x', tokenId: 'a', tokenSecret: 'b' },
      })
      .expect(403);
  });

  it('removes the server node when the server is deleted', async () => {
    await request(app.getHttpServer()).delete(`/servers/${serverId}`).set(authed()).expect(204);

    const response = await request(app.getHttpServer()).get('/topology').set(authed()).expect(200);

    expect(response.body.nodes).toEqual([]);
  });
});
