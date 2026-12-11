import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { DiagnosticsService } from './diagnostics.service';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';

@Controller('diagnostics')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DiagnosticsController {
  constructor(private readonly diagnosticsService: DiagnosticsService) {}

  @Post('integrity-check')
  @AdminOnly()
  async runIntegrityCheck() {
    return this.diagnosticsService.runIntegrityCheck();
  }

  @Get('integrity-history')
  async getScanHistory() {
    return this.diagnosticsService.getScanHistory();
  }
}
