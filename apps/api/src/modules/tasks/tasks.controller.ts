import { Controller, Get, Param, Patch, Body, Post, UseInterceptors, UploadedFile, UseGuards, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TasksService } from './tasks.service';
import { UpdateTaskDto } from './dto/task.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { UploadsService } from '../uploads/uploads.service';

@Controller('tasks')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly uploadsService: UploadsService,
  ) {}

  @Get('job-order/:jobOrderId')
  @Roles('ADMIN', 'EMPLOYEE')
  getTasksForJobOrder(@Param('jobOrderId') jobOrderId: string) {
    return this.tasksService.getTasksForJobOrder(jobOrderId);
  }

  @Get('my-tasks')
  @Roles('ADMIN', 'EMPLOYEE')
  getMyTasks(@GetUser() user: any) {
    return this.tasksService.getTasksForUser(user.id);
  }

  @Get(':id')
  @Roles('ADMIN', 'EMPLOYEE')
  getTaskDetail(@Param('id') id: string) {
    return this.tasksService.getTaskDetail(id);
  }

  @Patch(':id/status')
  @Roles('ADMIN', 'EMPLOYEE')
  updateTaskStatus(@Param('id') id: string, @Body() dto: UpdateTaskDto) {
    return this.tasksService.updateTaskStatus(id, dto);
  }

  @Post(':id/proof')
  @Roles('ADMIN', 'EMPLOYEE')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.match(/\/(jpg|jpeg|png|gif)$/)) {
        return cb(new BadRequestException('Only image files are allowed!'), false);
      }
      cb(null, true);
    }
  }))
  async uploadProofImage(@Param('id') id: string, @UploadedFile() file: Express.Multer.File, @GetUser() user: any) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    
    // Upload to Supabase Storage and get public URL
    const uploadResult = await this.uploadsService.uploadFile(file);
    
    // Save URL to database and mark task as completed
    const updatedTask = await this.tasksService.updateTaskProofUrl(id, uploadResult.url, user.id);
    return updatedTask;
  }

  @Patch(':id/sub-tasks/:subTaskId')
  @Roles('ADMIN', 'EMPLOYEE')
  toggleSubTask(
    @Param('id') id: string,
    @Param('subTaskId') subTaskId: string,
    @Body('isDone') isDone: boolean,
    @GetUser() user: any,
  ) {
    if (typeof isDone !== 'boolean') {
      throw new BadRequestException('isDone must be a boolean');
    }
    return this.tasksService.toggleSubTask(id, subTaskId, isDone, user.id);
  }

  @Post(':id/skip')
  @Roles('ADMIN', 'EMPLOYEE')
  skipTask(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @GetUser() user: any,
  ) {
    if (!reason) {
      throw new BadRequestException('Skip reason is required');
    }
    return this.tasksService.skipTask(id, reason, user.id);
  }

  @Post(':id/inventory')
  @Roles('ADMIN', 'EMPLOYEE')
  addInventoryToTask(
    @Param('id') id: string,
    @Body('inventoryItemId') inventoryItemId: string,
    @Body('quantity') quantity: number,
    @GetUser() user: any,
  ) {
    if (!inventoryItemId || !quantity) {
      throw new BadRequestException('inventoryItemId and quantity are required');
    }
    return this.tasksService.addInventoryItemToTask(id, inventoryItemId, quantity, user.id);
  }
}
