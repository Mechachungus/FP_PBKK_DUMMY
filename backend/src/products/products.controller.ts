import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { AuthUser } from '../auth/dto/jwt-payload.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { handlePrismaError } from '../common/prisma-error.handler';
import { DeleteFilesOnErrorInterceptor } from '../upload/delete-files-on-error.interceptor';
import {
  buildImageUploadOptions,
  MAX_IMAGES_PER_PRODUCT,
} from '../upload/image-upload.options';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(@Query() query: QueryProductsDto) {
    return this.productsService.findAllPublic(query);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  findMine(@CurrentUser() user: AuthUser) {
    return this.productsService.findMine(user.id);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    try {
      return await this.productsService.findOnePublic(id);
    } catch (error) {
      handlePrismaError(error, 'fetch product');
    }
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  @UseInterceptors(
    FilesInterceptor('images', MAX_IMAGES_PER_PRODUCT, buildImageUploadOptions()),
    DeleteFilesOnErrorInterceptor,
  )
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProductDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    try {
      return await this.productsService.create(user.id, dto, files ?? []);
    } catch (error) {
      handlePrismaError(error, 'create product');
    }
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  @UseInterceptors(
    FilesInterceptor('images', MAX_IMAGES_PER_PRODUCT, buildImageUploadOptions()),
    DeleteFilesOnErrorInterceptor,
  )
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProductDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    try {
      return await this.productsService.update(id, user.id, dto, files ?? []);
    } catch (error) {
      handlePrismaError(error, 'update product');
    }
  }

  @Delete(':id/images/:imageId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  async removeImage(
    @Param('id') productId: string,
    @Param('imageId') imageId: string,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      return await this.productsService.removeImage(
        productId,
        imageId,
        user.id,
      );
    } catch (error) {
      handlePrismaError(error, 'delete product image');
    }
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SELLER')
  async remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    try {
      return await this.productsService.softDelete(id, user.id);
    } catch (error) {
      handlePrismaError(error, 'delete product');
    }
  }
}
