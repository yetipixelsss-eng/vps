import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CmsService } from './cms.service';
import type {
  CmsPage,
  CmsPageList,
  CmsPublishedPage,
  CmsPublishedPageSummary,
  CmsMenu,
  ContactEnquiryList,
  IpComplaintList,
  SeoRedirect,
} from './cms.service';
import {
  CmsPageListQueryDto,
  ContactEnquiryListQueryDto,
  CreateCmsPageDto,
  CreateRedirectDto,
  ResolveIpComplaintDto,
  SubmitContactDto,
  SubmitIpComplaintDto,
  UpdateContactEnquiryDto,
  UpdateCmsPageDto,
  UpdateMenuDto,
} from './dto/cms.dto';

@ApiTags('Website CMS, SEO & Legal')
@Controller('cms')
export class CmsController {
  constructor(private readonly cmsService: CmsService) {}

  // ---------- Public Website & SEO Endpoints ----------

  @Public()
  @Get('pages')
  @ApiOperation({ summary: 'List published CMS pages (or filter by pageType)' })
  listPublished(
    @Query('pageType') pageType?: string,
  ): Promise<CmsPublishedPageSummary[]> {
    return this.cmsService.listPublishedPages(pageType);
  }

  @Public()
  @Get('pages/:slug')
  @ApiOperation({ summary: 'Get a published CMS page, homepage, blog, or legal policy by slug' })
  getPublished(@Param('slug') slug: string): Promise<CmsPublishedPage> {
    return this.cmsService.getPublishedBySlug(slug);
  }

  @Public()
  @Get('menus')
  @ApiOperation({ summary: 'Get CMS-managed header and footer menus' })
  getMenus() {
    return this.cmsService.getMenus();
  }

  @Public()
  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml')
  @ApiOperation({ summary: 'Dynamic XML sitemap for published pages & active products' })
  sitemap() {
    return this.cmsService.generateSitemapXml();
  }

  @Public()
  @Get('robots.txt')
  @Header('Content-Type', 'text/plain')
  @ApiOperation({ summary: 'Robots.txt SEO directives' })
  robots() {
    return this.cmsService.getRobotsTxt();
  }

  @Public()
  @Post('contact')
  @ApiOperation({ summary: 'Submit Contact Us / buyer consultation enquiry' })
  submitContact(@Body() dto: SubmitContactDto) {
    return this.cmsService.submitContact(dto);
  }

  @Public()
  @Post('ip-complaints')
  @ApiOperation({ summary: 'Submit a Copyright / IP Complaint with reference tracking' })
  submitIpComplaint(@Body() dto: SubmitIpComplaintDto) {
    return this.cmsService.submitIpComplaint(dto);
  }

  // ---------- Admin CMS, Redirects & IP Investigation ----------

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Get('admin/contacts')
  @ApiOperation({ summary: 'List contact enquiries for CRM follow-up' })
  listContactEnquiries(
    @Query() query: ContactEnquiryListQueryDto,
  ): Promise<ContactEnquiryList> {
    return this.cmsService.listContactEnquiries(
      query.status,
      query.page,
      query.limit,
    );
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Patch('admin/contacts/:id')
  @ApiOperation({ summary: 'Update a contact enquiry status' })
  updateContactEnquiry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContactEnquiryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.cmsService.updateContactEnquiry(id, dto, actor);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Get('admin/pages')
  @ApiOperation({ summary: 'List all draft and published CMS pages' })
  listAdminPages(@Query() query: CmsPageListQueryDto): Promise<CmsPageList> {
    return this.cmsService.listAdminPages(
      query.pageType,
      query.page,
      query.limit,
    );
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Post('admin/pages')
  @ApiOperation({ summary: 'Create a CMS page, blog, or landing page (Draft)' })
  createPage(
    @Body() dto: CreateCmsPageDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<CmsPage> {
    return this.cmsService.createPage(dto, actor);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Patch('admin/pages/:id')
  @ApiOperation({ summary: 'Update CMS page content & SEO metadata' })
  updatePage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCmsPageDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<CmsPage> {
    return this.cmsService.updatePage(id, dto, actor);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Get('admin/pages/:id/preview')
  @ApiOperation({ summary: 'Preview draft CMS page before publishing (BRD §18)' })
  previewPage(@Param('id', ParseUUIDPipe) id: string): Promise<CmsPage> {
    return this.cmsService.previewPage(id);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Post('admin/pages/:id/publish')
  @ApiOperation({ summary: 'Publish CMS page' })
  publishPage(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<CmsPage> {
    return this.cmsService.setPublishStatus(id, true, actor);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Post('admin/pages/:id/unpublish')
  @ApiOperation({ summary: 'Unpublish CMS page back to Draft' })
  unpublishPage(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<CmsPage> {
    return this.cmsService.setPublishStatus(id, false, actor);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Put('admin/menus/:location')
  @ApiOperation({ summary: 'Update header or footer menu configuration' })
  updateMenu(
    @Param('location') location: 'header' | 'footer',
    @Body() dto: UpdateMenuDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<CmsMenu> {
    return this.cmsService.updateMenu(location, dto.items, actor);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Get('admin/redirects')
  listRedirects(): Promise<SeoRedirect[]> {
    return this.cmsService.listRedirects();
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Post('admin/redirects')
  createRedirect(@Body() dto: CreateRedirectDto): Promise<SeoRedirect> {
    return this.cmsService.createRedirect(dto);
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Get('admin/ip-complaints')
  listIpComplaints(
    @Query() pagination: PaginationQueryDto,
  ): Promise<IpComplaintList> {
    return this.cmsService.listIpComplaints(
      pagination.page,
      pagination.limit,
    );
  }

  @ApiBearerAuth()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Patch('admin/ip-complaints/:id')
  @ApiOperation({ summary: 'Investigate IP complaint and optionally suspend product' })
  resolveIpComplaint(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveIpComplaintDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.cmsService.resolveIpComplaint(id, dto, actor);
  }
}
