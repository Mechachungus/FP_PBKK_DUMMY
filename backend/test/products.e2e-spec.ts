import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { readdirSync, rmSync, existsSync } from 'fs';
import { resolve } from 'path';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';
import { getUploadDir } from '../src/upload/image-upload.options';

// Minimal valid magic-byte buffers for testing multi-format uploads
const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52,
]);
const JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48,
]);
const GIF_BUFFER = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x3b', 'ascii');
const WEBP_BUFFER = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x10, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
  Buffer.from('VP8 ', 'ascii'),
]);

function listUploadFiles(): string[] {
  const dir = resolve(getUploadDir());
  if (!existsSync(dir)) return [];
  return readdirSync(dir);
}

describe('Products & Uploads (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let seller1Token: string;
  let seller2Token: string;
  let customerToken: string;
  let categoryId: string;

  async function registerUser(
    email: string,
    name: string,
    role: 'SELLER' | 'CUSTOMER',
  ) {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, name, password: 'Password123', role })
      .expect(201);
    return res.body.access_token as string;
  }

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
    rmSync(resolve(getUploadDir()), { recursive: true, force: true });

    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.cartItem.deleteMany();
    await prisma.productImage.deleteMany();
    await prisma.product.deleteMany();
    await prisma.category.deleteMany();
    await prisma.user.deleteMany();

    seller1Token = await registerUser('seller1@example.com', 'Seller One', 'SELLER');
    seller2Token = await registerUser('seller2@example.com', 'Seller Two', 'SELLER');
    customerToken = await registerUser('customer@example.com', 'Buyer One', 'CUSTOMER');

    const catRes = await request(app.getHttpServer())
      .post('/categories')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ name: 'Electronics' })
      .expect(201);
    categoryId = catRes.body.id as string;
  });

  afterAll(async () => {
    rmSync(resolve(getUploadDir()), { recursive: true, force: true });
    await prisma.productImage.deleteMany();
    await prisma.product.deleteMany();
    await prisma.category.deleteMany();
    await prisma.user.deleteMany();
    await app.close();
  });

  describe('Categories', () => {
    it('allows public listing and blocks customers from creating categories', async () => {
      const list = await request(app.getHttpServer())
        .get('/categories')
        .expect(200);
      expect(list.body).toHaveLength(1);
      expect(list.body[0].slug).toBe('electronics');

      await request(app.getHttpServer())
        .post('/categories')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ name: 'Fashion' })
        .expect(403);
    });
  });

  describe('POST /products & multi-image uploads', () => {
    it('creates a product with multiple valid image formats and auto-generated unique SKU', async () => {
      const res1 = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Mechanical Keyboard')
        .field('description', 'Tactile switches with aluminum frame')
        .field('priceIdr', '850000')
        .field('stock', '25')
        .field('categoryId', categoryId)
        .attach('images', PNG_BUFFER, { filename: 'one.png', contentType: 'image/png' })
        .attach('images', JPEG_BUFFER, { filename: 'two.jpg', contentType: 'image/jpeg' })
        .attach('images', GIF_BUFFER, { filename: 'three.gif', contentType: 'image/gif' })
        .attach('images', WEBP_BUFFER, { filename: 'four.webp', contentType: 'image/webp' })
        .expect(201);

      expect(res1.body.sku).toMatch(/^SKU-ELE-\d{4}-[A-F0-9]{6}$/);
      expect(res1.body.priceIdr).toBe(850000);
      expect(res1.body.images).toHaveLength(4);

      const res2 = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Wireless Mouse')
        .field('description', 'Ergonomic wireless office mouse')
        .field('priceIdr', '350000')
        .field('stock', '12')
        .field('categoryId', categoryId)
        .expect(201);

      expect(res2.body.sku).not.toBe(res1.body.sku);
    });

    it('rejects unauthenticated (401) and customer (403) product creation', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .field('name', 'No Auth Item')
        .field('description', 'Should fail with 401')
        .field('priceIdr', '10000')
        .field('stock', '5')
        .field('categoryId', categoryId)
        .expect(401);

      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${customerToken}`)
        .field('name', 'Customer Item')
        .field('description', 'Should fail with 403')
        .field('priceIdr', '10000')
        .field('stock', '5')
        .field('categoryId', categoryId)
        .expect(403);
    });

    it('rejects wrong MIME type with 400', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Bad Upload')
        .field('description', 'Uploading a text file instead of image')
        .field('priceIdr', '10000')
        .field('stock', '5')
        .field('categoryId', categoryId)
        .attach('images', Buffer.from('not an image'), {
          filename: 'evil.txt',
          contentType: 'text/plain',
        })
        .expect(400);

      expect(listUploadFiles()).toHaveLength(0);
    });

    it('rejects spoofed extension/MIME with non-image content (400) and deletes already saved files', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Spoofed Upload')
        .field('description', 'One valid PNG plus one fake PNG script')
        .field('priceIdr', '10000')
        .field('stock', '5')
        .field('categoryId', categoryId)
        .attach('images', PNG_BUFFER, { filename: 'valid.png', contentType: 'image/png' })
        .attach('images', Buffer.from('<?php echo "hacked"; ?>'), {
          filename: 'fake.png',
          contentType: 'image/png',
        })
        .expect(400);

      expect(listUploadFiles()).toHaveLength(0);
    });

    it('deletes saved files when DB write fails (invalid categoryId)', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Orphan Test')
        .field('description', 'Category does not exist in database')
        .field('priceIdr', '10000')
        .field('stock', '5')
        .field('categoryId', 'non-existent-category-id')
        .attach('images', PNG_BUFFER, { filename: 'cleanme.png', contentType: 'image/png' })
        .expect(400);

      expect(listUploadFiles()).toHaveLength(0);
    });

    it('deletes saved files when DTO validation fails', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'A')
        .field('description', 'Short name triggers validation error')
        .field('priceIdr', '-500')
        .field('stock', '5')
        .field('categoryId', categoryId)
        .attach('images', PNG_BUFFER, { filename: 'cleanme2.png', contentType: 'image/png' })
        .expect(400);

      expect(listUploadFiles()).toHaveLength(0);
    });

    it('rejects oversized files (> 5 MB) with 413', async () => {
      const oversized = Buffer.concat([
        PNG_BUFFER,
        Buffer.alloc(5 * 1024 * 1024 + 1024),
      ]);

      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Huge Image')
        .field('description', 'File exceeds 5MB limit')
        .field('priceIdr', '10000')
        .field('stock', '5')
        .field('categoryId', categoryId)
        .attach('images', oversized, { filename: 'huge.png', contentType: 'image/png' })
        .expect(413);

      expect(listUploadFiles()).toHaveLength(0);
    });
  });

  describe('Ownership, edit, image delete, and soft delete', () => {
    it('blocks another seller from editing or deleting (403) and supports soft delete', async () => {
      const created = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Original Item')
        .field('description', 'Owned by Seller One')
        .field('priceIdr', '150000')
        .field('stock', '10')
        .field('categoryId', categoryId)
        .attach('images', PNG_BUFFER, { filename: 'item.png', contentType: 'image/png' })
        .expect(201);

      const productId = created.body.id as string;
      const imageId = created.body.images[0].id as string;

      // Another seller cannot edit, delete image, or delete product -> 403
      await request(app.getHttpServer())
        .patch(`/products/${productId}`)
        .set('Authorization', `Bearer ${seller2Token}`)
        .field('name', 'Stolen Edit')
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/products/${productId}/images/${imageId}`)
        .set('Authorization', `Bearer ${seller2Token}`)
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/products/${productId}`)
        .set('Authorization', `Bearer ${seller2Token}`)
        .expect(403);

      // Owner can update and add an image
      const updated = await request(app.getHttpServer())
        .patch(`/products/${productId}`)
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Updated Item')
        .field('priceIdr', '175000')
        .attach('images', JPEG_BUFFER, { filename: 'item2.jpg', contentType: 'image/jpeg' })
        .expect(200);

      expect(updated.body.name).toBe('Updated Item');
      expect(updated.body.priceIdr).toBe(175000);
      expect(updated.body.images).toHaveLength(2);

      // Owner can list only their own products
      const mine1 = await request(app.getHttpServer())
        .get('/products/mine')
        .set('Authorization', `Bearer ${seller1Token}`)
        .expect(200);
      expect(mine1.body).toHaveLength(1);

      const mine2 = await request(app.getHttpServer())
        .get('/products/mine')
        .set('Authorization', `Bearer ${seller2Token}`)
        .expect(200);
      expect(mine2.body).toHaveLength(0);

      // Owner can delete a single image
      await request(app.getHttpServer())
        .delete(`/products/${productId}/images/${imageId}`)
        .set('Authorization', `Bearer ${seller1Token}`)
        .expect(200);

      // Owner soft-deletes product
      await request(app.getHttpServer())
        .delete(`/products/${productId}`)
        .set('Authorization', `Bearer ${seller1Token}`)
        .expect(200);

      // Public GET returns 404 and list excludes it, but DB record still exists
      await request(app.getHttpServer())
        .get(`/products/${productId}`)
        .expect(404);

      const publicList = await request(app.getHttpServer())
        .get('/products')
        .expect(200);
      expect(publicList.body.items).toHaveLength(0);
      expect(publicList.body.meta).toMatchObject({ total: 0, page: 1 });

      const dbProduct = await prisma.product.findUnique({
        where: { id: productId },
      });
      expect(dbProduct).not.toBeNull();
      expect(dbProduct!.deletedAt).not.toBeNull();
      expect(dbProduct!.isAvailable).toBe(false);
    });

    it('rejects PATCH uploads exceeding 5 total images (400) and deletes rejected files', async () => {
      const created = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Max Images Item')
        .field('description', 'Starts with 4 images')
        .field('priceIdr', '99000')
        .field('stock', '10')
        .field('categoryId', categoryId)
        .attach('images', PNG_BUFFER, { filename: '1.png', contentType: 'image/png' })
        .attach('images', PNG_BUFFER, { filename: '2.png', contentType: 'image/png' })
        .attach('images', PNG_BUFFER, { filename: '3.png', contentType: 'image/png' })
        .attach('images', PNG_BUFFER, { filename: '4.png', contentType: 'image/png' })
        .expect(201);

      const productId = created.body.id as string;
      const beforeFiles = listUploadFiles();
      expect(beforeFiles).toHaveLength(4);

      // Adding 2 more would make 6 (> 5) -> 400 and delete the 2 newly saved files
      await request(app.getHttpServer())
        .patch(`/products/${productId}`)
        .set('Authorization', `Bearer ${seller1Token}`)
        .attach('images', JPEG_BUFFER, { filename: '5.jpg', contentType: 'image/jpeg' })
        .attach('images', JPEG_BUFFER, { filename: '6.jpg', contentType: 'image/jpeg' })
        .expect(400);

      expect(listUploadFiles()).toHaveLength(4);
    });

    it('automatically makes restocked products available unless explicitly disabled', async () => {
      const created = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Restock Item')
        .field('description', 'Created with zero stock')
        .field('priceIdr', '120000')
        .field('stock', '0')
        .field('categoryId', categoryId)
        .expect(201);

      expect(created.body.isAvailable).toBe(true);
      expect(created.body.available).toBe(false);

      // Restock -> automatically available
      const restocked = await request(app.getHttpServer())
        .patch(`/products/${created.body.id}`)
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('stock', '8')
        .expect(200);
      expect(restocked.body.available).toBe(true);

      // Seller explicitly disables -> stays unavailable even with stock > 0
      const disabled = await request(app.getHttpServer())
        .patch(`/products/${created.body.id}`)
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('isAvailable', 'false')
        .field('stock', '15')
        .expect(200);
      expect(disabled.body.isAvailable).toBe(false);
      expect(disabled.body.available).toBe(false);
    });
  });

  describe('Phase 3: browse, search, filter, sort, pagination', () => {
    it('supports search, category, price range, availability, sorting (incl. popular), and pagination', async () => {
      const fashionCat = await request(app.getHttpServer())
        .post('/categories')
        .set('Authorization', `Bearer ${seller1Token}`)
        .send({ name: 'Fashion' })
        .expect(201);

      const p1 = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Budget Earbuds')
        .field('description', 'Clear wireless audio for daily commute')
        .field('priceIdr', '150000')
        .field('stock', '10')
        .field('categoryId', categoryId)
        .expect(201);

      const p2 = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Studio Headphones')
        .field('description', 'Reference grade wireless sound')
        .field('priceIdr', '1500000')
        .field('stock', '0')
        .field('categoryId', categoryId)
        .expect(201);

      const p3 = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Canvas Jacket')
        .field('description', 'Warm everyday outerwear')
        .field('priceIdr', '450000')
        .field('stock', '5')
        .field('categoryId', fashionCat.body.id as string)
        .expect(201);

      // Seed orders directly to test popularity (p3 sold 5, p1 sold 2, p2 cancelled 10)
      const seller = await prisma.user.findUnique({ where: { email: 'seller1@example.com' } });
      const buyer = await prisma.user.findUnique({ where: { email: 'customer@example.com' } });

      await prisma.order.create({
        data: {
          orderNumber: 'ORD-TEST-1',
          customerId: buyer!.id,
          sellerId: seller!.id,
          status: 'DELIVERED',
          totalIdr: 2250000,
          shippingAddress: 'Jl. Test 1',
          items: {
            create: {
              productId: p3.body.id as string,
              productName: 'Canvas Jacket',
              priceAtPurchase: 450000,
              quantity: 5,
            },
          },
        },
      });

      await prisma.order.create({
        data: {
          orderNumber: 'ORD-TEST-2',
          customerId: buyer!.id,
          sellerId: seller!.id,
          status: 'SHIPPED',
          totalIdr: 300000,
          shippingAddress: 'Jl. Test 1',
          items: {
            create: {
              productId: p1.body.id as string,
              productName: 'Budget Earbuds',
              priceAtPurchase: 150000,
              quantity: 2,
            },
          },
        },
      });

      await prisma.order.create({
        data: {
          orderNumber: 'ORD-TEST-3',
          customerId: buyer!.id,
          sellerId: seller!.id,
          status: 'CANCELLED',
          totalIdr: 15000000,
          shippingAddress: 'Jl. Test 1',
          items: {
            create: {
              productId: p2.body.id as string,
              productName: 'Studio Headphones',
              priceAtPurchase: 1500000,
              quantity: 10,
            },
          },
        },
      });

      // Search by description
      const searchRes = await request(app.getHttpServer())
        .get('/products?search=wireless')
        .expect(200);
      expect(searchRes.body.items).toHaveLength(2);

      // Filter by category slug
      const catRes = await request(app.getHttpServer())
        .get('/products?category=fashion')
        .expect(200);
      expect(catRes.body.items).toHaveLength(1);
      expect(catRes.body.items[0].id).toBe(p3.body.id);

      // Filter by price range
      const priceRes = await request(app.getHttpServer())
        .get('/products?minPrice=100000&maxPrice=500000')
        .expect(200);
      expect(priceRes.body.items).toHaveLength(2);

      // Filter by availability
      const inStockRes = await request(app.getHttpServer())
        .get('/products?inStock=true')
        .expect(200);
      expect(inStockRes.body.items).toHaveLength(2);

      const outOfStockRes = await request(app.getHttpServer())
        .get('/products?inStock=false')
        .expect(200);
      expect(outOfStockRes.body.items).toHaveLength(1);
      expect(outOfStockRes.body.items[0].id).toBe(p2.body.id);

      // Sort by price ascending & descending
      const ascRes = await request(app.getHttpServer())
        .get('/products?sort=price_asc')
        .expect(200);
      expect(ascRes.body.items.map((p: { priceIdr: number }) => p.priceIdr)).toEqual([
        150000, 450000, 1500000,
      ]);

      const descRes = await request(app.getHttpServer())
        .get('/products?sort=price_desc')
        .expect(200);
      expect(descRes.body.items.map((p: { priceIdr: number }) => p.priceIdr)).toEqual([
        1500000, 450000, 150000,
      ]);

      // Sort by popularity (cancelled order excluded -> p3(5), p1(2), p2(0))
      const popRes = await request(app.getHttpServer())
        .get('/products?sort=popular')
        .expect(200);
      expect(popRes.body.items.map((p: { id: string }) => p.id)).toEqual([
        p3.body.id,
        p1.body.id,
        p2.body.id,
      ]);
      expect(popRes.body.items[0].unitsSold).toBe(5);

      // Pagination
      const page1 = await request(app.getHttpServer())
        .get('/products?sort=price_asc&page=1&limit=2')
        .expect(200);
      expect(page1.body.items).toHaveLength(2);
      expect(page1.body.meta).toEqual({ total: 3, page: 1, limit: 2, totalPages: 2 });

      const page2 = await request(app.getHttpServer())
        .get('/products?sort=price_asc&page=2&limit=2')
        .expect(200);
      expect(page2.body.items).toHaveLength(1);

      // Page size cap enforced (> 50 rejected)
      await request(app.getHttpServer())
        .get('/products?limit=100')
        .expect(400);
    });
  });

  describe('GET /upload/:filename (public serving & security)', () => {
    it('serves uploaded product images publicly and blocks traversal and directory listing', async () => {
      const created = await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${seller1Token}`)
        .field('name', 'Public Image Item')
        .field('description', 'Check public image serving')
        .field('priceIdr', '50000')
        .field('stock', '3')
        .field('categoryId', categoryId)
        .attach('images', PNG_BUFFER, { filename: 'public.png', contentType: 'image/png' })
        .expect(201);

      const filename = created.body.images[0].filename as string;

      // Public access (no Authorization header) succeeds
      const imgRes = await request(app.getHttpServer())
        .get(`/upload/${filename}`)
        .expect(200);
      expect(imgRes.headers['content-type']).toBe('image/png');

      // No directory listing route
      await request(app.getHttpServer()).get('/upload').expect(404);

      // Path traversal blocked
      await request(app.getHttpServer())
        .get('/upload/..%2Fpackage.json')
        .expect(404);
      await request(app.getHttpServer())
        .get('/upload/..%2F..%2F.env')
        .expect(404);
      await request(app.getHttpServer())
        .get('/upload/not-an-image.txt')
        .expect(404);
      await request(app.getHttpServer())
        .get('/upload/missing.png')
        .expect(404);
    });
  });
});
