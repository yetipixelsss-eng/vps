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
  @ApiOperation({ summary: 'Check API, PostgreSQL, and Supabase health' })
  @ApiResponse({ status: 200, description: 'Service, database, and Supabase status' })
  check(): Promise<HealthStatus> {
    return this.healthService.check();
  }
}
