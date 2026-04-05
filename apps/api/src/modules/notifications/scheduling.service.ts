import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class SchedulingService {
  private readonly logger = new Logger(SchedulingService.name);

  constructor(
    @InjectQueue('notifications') private readonly notificationsQueue: Queue,
  ) {}

  /**
   * جدولة تنبيه لأمر تشغيل (Job Order)
   * @param jobOrderId معرف أمر التشغيل
   * @param type نوع التنبيه (مثلاً: REMINDER_24H)
   * @param executionTime وقت التنفيذ الفعلي
   * @param recipientId معرف المستلم
   */
  async scheduleJobReminder(
    jobOrderId: string,
    type: string,
    executionTime: Date,
    recipientId: string,
    delayMs: number
  ) {
    if (delayMs < 0) return; // الوقت قد مضى بالفعل

    const jobId = `${jobOrderId}-${type}`;
    
    this.logger.log(`⏳ Scheduling ${type} for JO ${jobOrderId} in ${delayMs / 1000 / 60} minutes`);

    await this.notificationsQueue.add(
      'job-reminder',
      {
        jobOrderId,
        type,
        recipientId,
        title: this.getReminderTitle(type),
        body: this.getReminderBody(type, executionTime),
      },
      {
        delay: delayMs,
        jobId, // لتجنب التكرار بنفس الـ ID
        removeOnComplete: true,
      }
    );
  }

  private getReminderTitle(type: string): string {
    switch (type) {
      case 'REMINDER_24H': return 'تذكير: موعد التنفيذ غداً 🎈';
      case 'REMINDER_3H': return 'تنبيه: 3 ساعات على الموعد 🕒';
      case 'REMINDER_1H': return 'استعداد: ساعة واحدة متبقية 🚀';
      default: return 'تنبيه جديد من Palloncino';
    }
  }

  private getReminderBody(type: string, executionTime: Date): string {
    const timeStr = executionTime.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
    return `لديك مهمة مجدولة للتنفيذ في تمام الساعة ${timeStr}. يرجى مراجعة التفاصيل.`;
  }
}
