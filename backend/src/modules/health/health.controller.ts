import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { HealthService, HealthStatus } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Check API, PostgreSQL, and Cloudinary health' })
  @ApiResponse({ status: 200, description: 'Service, database, and Cloudinary status' })
  check(): Promise<HealthStatus> {
    return this.healthService.check();
  }
}
