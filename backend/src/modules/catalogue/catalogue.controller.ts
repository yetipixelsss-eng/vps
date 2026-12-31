import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { RoleCode } from '../../common/constants/roles.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { getMaxUploadBytes, StorageService } from '../../core/storage/storage.service';
import { CatalogueService } from './catalogue.service';
import {
  AddProductImageDto,
  AdminProductQueryDto,
  CreateCategoryDto,
  CreateProductDto,
  PublicProductQueryDto,
  ReorderProductImagesDto,
  UpdateCategoryDto,
  UpdateProductDto,
  UpdateProductStatusDto,
} from './dto/catalogue.dto';

@ApiTags('Catalogue')
@Controller('catalogue')
export class CatalogueController {
  constructor(
    private readonly catalogueService: CatalogueService,
    private readonly storage: StorageService,
  ) {}

  // ---------- Public Catalogue Routes ----------

  @Public()
  @Get('categories')
  @ApiOperation({ summary: 'List active product categories and subcategories' })
  listCategories() {
    return this.catalogueService.listCategories(false);
  }

  @Public()
  @Get('products')
  @ApiOperation({ summary: 'Search and filter active public products (supplier/cost hidden)' })
  listPublicProducts(@Query() query: PublicProductQueryDto) {
    return this.catalogueService.listPublicProducts(query);
  }

  @Public()
  @Get('products/compare')
  @ApiOperation({ summary: 'Compare 2–5 active products side by side' })
  compareProducts(@Query('ids') idsParam?: string) {
    const ids = (idsParam || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return this.catalogueService.comparePublicProducts(ids);
  }

  @Public()
  @Get('products/:id/spec-pdf')
  @ApiOperation({ summary: 'Download public product specification PDF (no supplier info)' })
  async downloadSpecPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const { filename, buffer } = await this.catalogueService.generatePublicSpecPdf(id);
    await this.storage.storeGeneratedFile(buffer, filename, 'application/pdf', 'products');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Public()
  @Get('products/:idOrSlug')
  @ApiOperation({ summary: 'Get active product details by UUID or slug (no supplier info)' })
  getPublicProduct(@Param('idOrSlug') idOrSlug: string) {
    return this.catalogueService.getPublicProduct(idOrSlug);
  }

  // ---------- Admin / Staff Catalogue Management ----------

  @ApiBearerAuth()
  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.MERCHANDISER,
    RoleCode.PROCUREMENT_MANAGER,
  )
  @Post('categories')
  @ApiOperation({ summary: 'Create a category or subcategory (Admin/Staff)' })
  createCategory(
    @Body() dto: CreateCategoryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogueService.createCategory(dto, actor);
  }

  @ApiBearerAuth()
  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.MERCHANDISER,
    RoleCode.PROCUREMENT_MANAGER,
  )
  @Patch('categories/:id')
  @ApiOperation({ summary: 'Update a category or subcategory (Admin/Staff)' })
  updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.catalogueService.updateCategory(id, dto, actor);
  }

  @ApiBearerAuth()
  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.MERCHANDISER,
    RoleCode.PROCUREMENT_MANAGER,
    RoleCode.SALES_MANAGER,
  )
  @Get('admin/products')
  @ApiOperation({ summary: 'List all products across statuses with internal fields' })
  listAdminProducts(@Query() query: AdminProductQueryDto) {
    return this.catalogueService.listAdminProducts(query);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER, RoleCode.PROCUREMENT_MANAGER)
  @Get('admin/products/export-csv')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="vps-products.csv"')
  async exportCsv(): Promise<string> {
    const csv = await this.catalogueService.exportCsv();
    await this.storage.storeGeneratedFile(
      Buffer.from(csv, 'utf8'),
      'vps-products.csv',
      'text/csv',
      'general',
    );
    return csv;
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER, RoleCode.PROCUREMENT_MANAGER)
  @Post('admin/products/import-csv')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: getMaxUploadBytes(), files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiOperation({ summary: 'Bulk upsert products from CSV by VPS SKU' })
  importCsv(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    if (!file) throw new BadRequestException('CSV file is required');
    return this.catalogueService.importCsv(file.buffer, actor);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER, RoleCode.PROCUREMENT_MANAGER)
  @Post('admin/products')
  @ApiOperation({ summary: 'Create a new product record' })
  createProduct(
    @Body() dto: CreateProductDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.catalogueService.createProduct(dto, actor, req.ip);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER, RoleCode.PROCUREMENT_MANAGER)
  @Patch('admin/products/:id')
  @ApiOperation({ summary: 'Update product specifications or internal fields' })
  updateProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.catalogueService.updateProduct(id, dto, actor, req.ip);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Patch('admin/products/:id/status')
  @ApiOperation({ summary: 'Change product status (Draft, Active, Inactive, Discontinued, Under Review)' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.catalogueService.updateProductStatus(id, dto.status, actor, req.ip);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER, RoleCode.PROCUREMENT_MANAGER)
  @Post('admin/products/:id/images')
  @ApiOperation({ summary: 'Attach an image to a product gallery' })
  addImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddProductImageDto,
  ) {
    return this.catalogueService.addProductImage(id, dto);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER, RoleCode.PROCUREMENT_MANAGER)
  @Patch('admin/products/:id/images/reorder')
  @ApiOperation({ summary: 'Reorder product gallery images (first becomes primary)' })
  reorderImages(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReorderProductImagesDto,
  ) {
    return this.catalogueService.reorderImages(id, dto.imageIds);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER, RoleCode.PROCUREMENT_MANAGER)
  @Delete('admin/products/:id/images/:imageId')
  @ApiOperation({ summary: 'Remove an image from a product gallery' })
  deleteImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.catalogueService.deleteImage(id, imageId);
  }
}
