import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { unlink } from 'fs/promises';
import { resolve } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import {
  getUploadDir,
  verifyUploadedImageContent,
} from '../upload/image-upload.options';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

const PRODUCT_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
  seller: { select: { id: true, name: true } },
  images: {
    orderBy: { sortOrder: 'asc' as const },
    select: { id: true, filename: true, sortOrder: true },
  },
};

export function generateSku(categorySlug: string): string {
  const prefix =
    categorySlug
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 3)
      .toUpperCase() || 'PRD';
  const year = new Date().getFullYear();
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `SKU-${prefix}-${year}-${suffix}`;
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    sellerId: string,
    dto: CreateProductDto,
    files: Express.Multer.File[] = [],
  ) {
    if (files.length > 0) {
      await verifyUploadedImageContent(files);
    }

    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new BadRequestException('Category not found');
    }

    const sku = generateSku(category.slug);

    return this.prisma.product.create({
      data: {
        sku,
        name: dto.name,
        description: dto.description,
        priceIdr: dto.priceIdr,
        stock: dto.stock,
        isAvailable: dto.isAvailable ?? dto.stock > 0,
        sellerId,
        categoryId: dto.categoryId,
        images:
          files.length > 0
            ? {
                create: files.map((file, index) => ({
                  filename: file.filename,
                  sortOrder: index,
                })),
              }
            : undefined,
      },
      include: PRODUCT_INCLUDE,
    });
  }

  findAllPublic() {
    return this.prisma.product.findMany({
      where: { deletedAt: null },
      include: PRODUCT_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  findMine(sellerId: string) {
    return this.prisma.product.findMany({
      where: { sellerId, deletedAt: null },
      include: PRODUCT_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOnePublic(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: PRODUCT_INCLUDE,
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  private async getOwnedProduct(id: string, sellerId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: { images: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    if (product.sellerId !== sellerId) {
      throw new ForbiddenException('You can only manage your own products');
    }

    return product;
  }

  async update(
    id: string,
    sellerId: string,
    dto: UpdateProductDto,
    files: Express.Multer.File[] = [],
  ) {
    if (files.length > 0) {
      await verifyUploadedImageContent(files);
    }

    const existing = await this.getOwnedProduct(id, sellerId);

    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new BadRequestException('Category not found');
      }
    }

    const nextSortOrder =
      existing.images.length > 0
        ? Math.max(...existing.images.map((img) => img.sortOrder)) + 1
        : 0;

    return this.prisma.product.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        priceIdr: dto.priceIdr,
        stock: dto.stock,
        isAvailable: dto.isAvailable,
        categoryId: dto.categoryId,
        images:
          files.length > 0
            ? {
                create: files.map((file, index) => ({
                  filename: file.filename,
                  sortOrder: nextSortOrder + index,
                })),
              }
            : undefined,
      },
      include: PRODUCT_INCLUDE,
    });
  }

  async removeImage(productId: string, imageId: string, sellerId: string) {
    await this.getOwnedProduct(productId, sellerId);

    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });

    if (!image) {
      throw new NotFoundException('Image not found');
    }

    await this.prisma.productImage.delete({ where: { id: imageId } });

    const filePath = resolve(getUploadDir(), image.filename);
    await unlink(filePath).catch(() => undefined);

    return { message: 'Image deleted successfully' };
  }

  async softDelete(id: string, sellerId: string) {
    await this.getOwnedProduct(id, sellerId);

    await this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date(), isAvailable: false },
    });

    return { message: 'Product deleted successfully' };
  }
}
