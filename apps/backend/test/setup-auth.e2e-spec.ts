import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';

const ADMIN = {
  username: 'matthew-admin',
  email: 'admin@thewton.example',
  password: 'a-very-secure-password-1!',
};

describe('Setup wizard and authentication (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let refreshToken: string;

  beforeAll(async () => {
    // Reset the test database so the suite always starts from a fresh install.
    const prisma = new PrismaClient();
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE automation_execution_logs, automation_rollback_snapshots, automation_actions,
        knowledge_base_entries, incidents, incident_patterns,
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports an incomplete wizard on a fresh install', async () => {
    const response = await request(app.getHttpServer()).get('/setup/status').expect(200);

    expect(response.body).toEqual({ wizardCompleted: false, databaseConnected: true });
  });

  it('blocks protected routes without a token', async () => {
    await request(app.getHttpServer()).get('/audit-logs').expect(401);
  });

  it('completes the setup wizard', async () => {
    const response = await request(app.getHttpServer())
      .post('/setup/complete')
      .send({
        organization: { name: 'Thewton Technologies', country: 'UG', timezone: 'Africa/Kampala' },
        admin: ADMIN,
        aiProvider: {
          type: 'OLLAMA',
          config: { host: 'http://10.0.0.15', port: 11434, model: 'llama3' },
        },
      })
      .expect(201);

    expect(response.body.organizationId).toEqual(expect.any(String));
  });

  it('marks the wizard as completed', async () => {
    const response = await request(app.getHttpServer()).get('/setup/status').expect(200);

    expect(response.body).toEqual({ wizardCompleted: true, databaseConnected: true });
  });

  it('rejects a second setup attempt', async () => {
    await request(app.getHttpServer())
      .post('/setup/complete')
      .send({
        organization: { name: 'Second Org' },
        admin: { username: 'intruder', email: 'x@y.example', password: 'irrelevant-pass-1!' },
      })
      .expect(409);
  });

  it('rejects invalid credentials', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: ADMIN.email, password: 'wrong-password' })
      .expect(401);
  });

  it('logs in with valid credentials and returns a token pair', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: ADMIN.email, password: ADMIN.password })
      .expect(200);

    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.refreshToken).toEqual(expect.any(String));
    expect(response.body.user.username).toBe(ADMIN.username);
    expect(response.body.user.role).toBe('Administrator');
    expect(response.body.user.permissions).toContain('audit.read');

    accessToken = response.body.accessToken;
    refreshToken = response.body.refreshToken;
  });

  it('returns the current user for a valid access token', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body.username).toBe(ADMIN.username);
  });

  it('serves audit logs to a user with audit.read', async () => {
    const response = await request(app.getHttpServer())
      .get('/audit-logs')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const actions = response.body.map((entry: { action: string }) => entry.action);
    expect(actions).toContain('setup.completed');
    expect(actions).toContain('auth.login');
  });

  it('returns 403 for a user without the required permission', async () => {
    const jwtService = app.get(JwtService);
    const limitedToken = await jwtService.signAsync({
      sub: '00000000-0000-0000-0000-000000000000',
      orgId: '00000000-0000-0000-0000-000000000000',
      username: 'limited',
      isSuperAdmin: false,
      permissions: ['servers.read'],
    });

    await request(app.getHttpServer())
      .get('/audit-logs')
      .set('Authorization', `Bearer ${limitedToken}`)
      .expect(403);
  });

  it('rotates the refresh token', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken })
      .expect(200);

    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.refreshToken).toEqual(expect.any(String));

    // The old refresh token must be unusable after rotation.
    await request(app.getHttpServer()).post('/auth/refresh').send({ refreshToken }).expect(401);

    refreshToken = response.body.refreshToken;
    accessToken = response.body.accessToken;
  });

  it('revokes the refresh token on logout', async () => {
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ refreshToken })
      .expect(204);

    await request(app.getHttpServer()).post('/auth/refresh').send({ refreshToken }).expect(401);
  });
});
