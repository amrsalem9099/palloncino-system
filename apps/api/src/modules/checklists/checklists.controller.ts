import { Controller, Get, Post, Body, Patch, Param, UseGuards, Query, Request } from '@nestjs/common';
import { ChecklistsService } from './checklists.service';
import { CreateChecklistItemDto, UpdateChecklistItemDto } from './dto/checklist.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ChecklistPhase } from '@prisma/client';
import { AuthUser } from '../auth/interfaces/auth.interface';

@Controller('checklists')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class ChecklistsController {
  constructor(private readonly checklistsService: ChecklistsService) {}

  @Post('items')
  @Roles('ADMIN', 'EMPLOYEE')
  createChecklistItem(@Body() createDto: CreateChecklistItemDto) {
    return this.checklistsService.createChecklistItem(createDto);
  }

  @Get('job-order/:jobOrderId')
  @Roles('ADMIN', 'EMPLOYEE')
  getChecklistsForJobOrder(
    @Param('jobOrderId') jobOrderId: string,
    @Query('phase') phase?: ChecklistPhase
  ) {
    return this.checklistsService.getChecklistsForJobOrder(jobOrderId, phase);
  }

  @Patch('items/:id')
  @Roles('ADMIN', 'EMPLOYEE')
  updateItemStatus(@Param('id') id: string, @Body() updateDto: UpdateChecklistItemDto, @Request() req) {
    const user = req.user as AuthUser;
    return this.checklistsService.updateItemStatus(id, updateDto, user);
  }
}
