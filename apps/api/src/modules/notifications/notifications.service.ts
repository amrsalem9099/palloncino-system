import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateNotificationDto } from './dto/notification.dto';
import { NotificationType } from '@prisma/client';
import * as admin from 'firebase-admin';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private isFirebaseInitialized = false;

  constructor(private readonly prisma: PrismaService) {
    this.initializeFirebase();
  }

  private initializeFirebase() {
    try {
      if (admin.apps.length === 0) {
        if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PRIVATE_KEY) {
          this.logger.warn('Firebase Admin SDK variables missing. Push notifications will be stubbed.');
          return;
        }

        admin.initializeApp({
          credential: admin.credential.cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
          }),
        });

        this.isFirebaseInitialized = true;
        this.logger.log('✅ Firebase Admin SDK Initialized Successfully');
      } else {
        this.isFirebaseInitialized = true;
      }
    } catch (error) {
      this.logger.error('Failed to initialize Firebase Admin SDK:', error);
    }
  }

  // ============================================================
  // 1. إنشاء إشعار وتخزينه
  // ============================================================
  async createNotification(dto: CreateNotificationDto) {
    const notification = await this.prisma.notification.create({
      data: {
        recipientId: dto.recipientId,
        senderId: dto.senderId,
        title: dto.title,
        body: dto.body,
        type: dto.type,
        imageUrl: dto.imageUrl,
        entityType: dto.entityType,
        entityId: dto.entityId,
      },
    });

    // إرسال FCM Push Notification
    await this.sendPushNotification(dto.recipientId, dto.title, dto.body);

    return notification;
  }

  // ============================================================
  // 2. جلب إشعارات المستخدم
  // ============================================================
  async getNotificationsForUser(userId: string) {
    return this.prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  // ============================================================
  // 3. تحديث حالة القراءة
  // ============================================================
  async markAsRead(notificationId: string) {
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { recipientId: userId, isRead: false },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  // ============================================================
  // 4. إرسال إشعار FCM Push (Firebase Cloud Messaging)
  // ============================================================
  private async sendPushNotification(userId: string, title: string, body: string) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { fcmTokens: true },
      });

      if (!user || user.fcmTokens.length === 0) {
        this.logger.debug(`No FCM tokens for user ${userId} — skipping push`);
        return;
      }

      // Send using Firebase Admin SDK
      if (this.isFirebaseInitialized) {
        const payload = {
          notification: { title, body },
          tokens: user.fcmTokens,
        };
        const response = await admin.messaging().sendEachForMulticast(payload);
        this.logger.log(`📱 Firebase Push success: ${response.successCount}, failed: ${response.failureCount}`);
      } else {
        this.logger.warn(`📱 [STUB] Push notification queued for user ${userId} (${user.fcmTokens.length} tokens). Configure Firebase to send real pushes.`);
      }
    } catch (error) {
      this.logger.error(`Push notification error for user ${userId}:`, error);
    }
  }

  // ============================================================
  // 5. Shortcut methods for common notification types
  // ============================================================
  async notifyOrderStatusChange(recipientId: string, orderId: string, newStatus: string) {
    return this.createNotification({
      recipientId,
      title: 'تحديث حالة الطلب',
      body: `تم تحديث حالة طلبك إلى: ${newStatus}`,
      type: NotificationType.ORDER_STATUS_CHANGE,
      entityType: 'order',
      entityId: orderId,
    });
  }

  async notifyTaskAssigned(recipientId: string, taskId: string, taskTitle: string) {
    return this.createNotification({
      recipientId,
      title: 'مهمة جديدة',
      body: `تم تعيين مهمة لك: ${taskTitle}`,
      type: NotificationType.TASK_ASSIGNED,
      entityType: 'task',
      entityId: taskId,
    });
  }

  async notifyPaymentStatus(recipientId: string, orderId: string, status: string) {
    return this.createNotification({
      recipientId,
      title: status === 'FULLY_PAID' ? 'تم استلام الدفع ✅' : 'فشل الدفع ❌',
      body: status === 'FULLY_PAID'
        ? 'تم استلام مبلغ الطلب بنجاح وسيتم البدء في التجهيز'
        : 'فشلت عملية الدفع. يرجى المحاولة مرة أخرى',
      type: NotificationType.PAYMENT_STATUS,
      entityType: 'order',
      entityId: orderId,
    });
  }
}
