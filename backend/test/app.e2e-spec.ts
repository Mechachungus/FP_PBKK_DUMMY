import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

function extractCookie(
  setCookieHeader: string[] | string | undefined,
  name: string,
): string | undefined {
  if (!setCookieHeader) return undefined;
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : [setCookieHeader];
  const match = list.find((c) => c.startsWith(`${name}=`));
  return match;
}

describe('Auth & Setup (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const basePassword = 'Password123';
  const customerEmail = 'customer@example.com';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    prisma = app.get(PrismaService);
    await app.init();
  });

  beforeEach(async () => {
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.cartItem.deleteMany();
    await prisma.productImage.deleteMany();
    await prisma.product.deleteMany();
    await prisma.category.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await app.close();
  });

  describe('GET /health', () => {
    it('returns ok status and allows configured CORS origin with credentials', async () => {
      const res = await request(app.getHttpServer())
        .get('/health')
        .set('Origin', 'http://localhost:3001')
        .expect(200);

      expect(res.body).toEqual({ status: 'ok' });
      expect(res.headers['access-control-allow-origin']).toBe(
        'http://localhost:3001',
      );
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    });
  });

  describe('POST /auth/register', () => {
    it('registers a user, hashes password & refresh token in DB, and sets httpOnly cookie', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: '  Customer@Example.com  ',
          name: '<b>Alice</b> Buyer',
          password: basePassword,
          role: 'CUSTOMER',
        })
        .expect(201);

      expect(res.body.access_token).toBeTruthy();
      expect(res.body.refresh_token).toBeUndefined();
      expect(res.body.user).toMatchObject({
        email: customerEmail,
        name: 'Alice Buyer',
        role: 'CUSTOMER',
      });
      expect(res.body.user).not.toHaveProperty('password');

      const cookie = extractCookie(res.headers['set-cookie'], 'refresh_token');
      expect(cookie).toBeDefined();
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');

      const dbUser = await prisma.user.findUnique({
        where: { email: customerEmail },
      });
      expect(dbUser).not.toBeNull();
      expect(dbUser!.password).not.toBe(basePassword);
      expect(await bcrypt.compare(basePassword, dbUser!.password)).toBe(true);
      expect(dbUser!.refreshToken).toBeTruthy();
    });

    it('rejects duplicate email with 409', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: customerEmail, name: 'Alice', password: basePassword })
        .expect(201);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: customerEmail, name: 'Alice2', password: basePassword })
        .expect(409);
    });

    it('rejects invalid email, weak password, and unknown fields with 400', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: 'not-an-email', name: 'A', password: 'weak' })
        .expect(400);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: customerEmail,
          name: 'Alice',
          password: basePassword,
          extraField: 'nope',
        })
        .expect(400);
    });
  });

  describe('POST /auth/login, /auth/refresh, /auth/logout, GET /auth/me', () => {
    it('completes full login -> me -> refresh rotation -> logout flow', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: customerEmail,
          name: 'Alice Buyer',
          password: basePassword,
          role: 'CUSTOMER',
        })
        .expect(201);

      const agent = request.agent(app.getHttpServer());

      // Login
      const loginRes = await agent
        .post('/auth/login')
        .send({ email: customerEmail, password: basePassword })
        .expect(200);

      const firstAccess = loginRes.body.access_token as string;
      const firstCookie = extractCookie(
        loginRes.headers['set-cookie'],
        'refresh_token',
      )!;
      expect(firstCookie).toContain('HttpOnly');

      // Wrong password -> 401
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: customerEmail, password: 'WrongPassword1' })
        .expect(401);

      // /auth/me without token -> 401
      await request(app.getHttpServer()).get('/auth/me').expect(401);

      // /auth/me with valid token -> 200
      const meRes = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${firstAccess}`)
        .expect(200);
      expect(meRes.body.user.email).toBe(customerEmail);

      // Refresh rotates token
      const refreshRes = await agent.post('/auth/refresh').expect(200);
      expect(refreshRes.body.access_token).toBeTruthy();
      const secondCookie = extractCookie(
        refreshRes.headers['set-cookie'],
        'refresh_token',
      )!;
      expect(secondCookie).not.toBe(firstCookie);

      // Reusing old cookie must fail (401)
      await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', firstCookie)
        .expect(401);

      // Missing cookie must fail (401)
      await request(app.getHttpServer()).post('/auth/refresh').expect(401);

      // Logout revokes token in DB
      await agent
        .post('/auth/logout')
        .set('Authorization', `Bearer ${refreshRes.body.access_token}`)
        .expect(200);

      const dbUserAfterLogout = await prisma.user.findUnique({
        where: { email: customerEmail },
      });
      expect(dbUserAfterLogout!.refreshToken).toBeNull();

      // Refresh after logout must fail (401)
      await request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', secondCookie)
        .expect(401);
    });
  });
});
