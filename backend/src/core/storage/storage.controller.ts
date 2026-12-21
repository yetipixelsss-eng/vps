import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { getMaxUploadBytes, StorageService } from './storage.service';

@ApiTags('Storage')
@Controller('storage')
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @ApiBearerAuth()
  @Post('upload')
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
  @ApiOperation({
    summary: 'Upload an image or document (PDF, JPG, PNG, XLSX, DOCX) with folder RBAC & size cap',
  })
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Query('folder') folder = 'general',
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.storage.uploadFile(file, folder, user);
  }

  @ApiBearerAuth()
  @Get('signed-url')
  @ApiOperation({ summary: 'Generate a short-lived signed download URL after RBAC verification' })
  getSignedUrl(
    @Query('key') key: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.storage.getSignedUrl(key, user);
  }

  @ApiBearerAuth()
  @Get('download')
  @ApiOperation({ summary: 'Download a private or public uploaded document after RBAC check' })
  async download(
    @Query('key') key: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ) {
    const file = await this.storage.readFileForDownload(key, user, false);
    if (file.redirectUrl) {
      return res.redirect(file.redirectUrl);
    }
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`);
    return res.send(file.buffer);
  }

  @Public()
  @Get('public/:folder/:filename')
  @ApiOperation({ summary: 'Serve public catalogue/CMS assets in local fallback mode' })
  async servePublicAsset(
    @Param('folder') folder: string,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const file = await this.storage.readFileForDownload(`${folder}/${filename}`, undefined, true);
    if (file.redirectUrl) {
      return res.redirect(file.redirectUrl);
    }
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(file.buffer);
  }
}
