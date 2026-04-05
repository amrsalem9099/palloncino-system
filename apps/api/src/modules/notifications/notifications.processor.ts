import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationType } from '@prisma/client';


@Processor('notifications')
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(private readonly notificationsService: NotificationsService) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    this.logger.log(`👷 Processing background job: ${job.name} (ID: ${job.id})`);

    switch (job.name) {
      case 'job-reminder':
        await this.handleJobReminder(job.data);
        break;
      
      default:
        this.logger.warn(`Unknown job type: ${job.name}`);
    }
  }

  private async handleJobReminder(data: any) {
    const { recipientId, title, body, jobOrderId, type } = data;

    this.logger.log(`🔔 Sending scheduled notification to User ${recipientId} for JO ${jobOrderId}`);

    await this.notificationsService.createNotification({
      recipientId,
      title,
      body,
      type: NotificationType.TASK_ASSIGNED, // Or a generic type
      entityType: 'job_order',
      entityId: jobOrderId,
    });
  }
}
