import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Kiểm tra trạng thái hoạt động của GrowerLink API' })
  check() {
    return {
      status: 'ok',
      service: 'farmx-api',
      scope: 'GrowerLink Packages 1B & 1C',
      timestamp: new Date().toISOString(),
    };
  }
}
