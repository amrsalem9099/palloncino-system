import { Controller, Get, Param, Patch, Body, UseGuards, Request } from '@nestjs/common';
import { JobOrdersService } from './job-orders.service';
import { UpdateJobOrderDto } from './dto/job-order.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('job-orders')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class JobOrdersController {
  constructor(private readonly jobOrdersService: JobOrdersService) {}

  @Get(':id')
  @Roles('ADMIN', 'EMPLOYEE')
  getJobOrderInfo(@Param('id') id: string) {
    return this.jobOrdersService.getJobOrderInfo(id);
  }

  @Patch(':id/status')
  @Roles('ADMIN', 'EMPLOYEE')
  updateJobOrderStatus(@Param('id') id: string, @Body() dto: UpdateJobOrderDto) {
    if (!dto.status) return null;
    return this.jobOrdersService.updateJobOrderStatus(id, dto.status);
  }
}
