require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  console.log('Seeding dummy tasks for Mobile App UI Testing...');

  const staff = await prisma.user.findFirst({
    where: { email: 'staff@palloncino.sa' }
  });

  if (!staff) {
    console.log('Staff user not found!');
    return;
  }

  // Create a dummy customer
  const customer = await prisma.user.create({
    data: {
      name: 'Dummy Customer',
      email: 'dummy_' + Date.now() + '@palloncino.sa',
      phone: '+966500' + Math.floor(Math.random() * 100000),
      role: 'CUSTOMER',
      customer: { create: {} }
    }
  });

  // Create a Job Order
  const jobOrder = await prisma.jobOrder.create({
    data: {
      joNumber: 'JO-DUMMY-' + Math.floor(Math.random() * 1000),
      status: 'CREATED',
      executionType: 'DELIVERY_INSTALL',
      createdById: staff.id,
      scheduledAt: new Date(Date.now() + 86400000),
    }
  });

  // 1. Pending Task (Today)
  await prisma.task.create({
    data: {
      jobOrderId: jobOrder.id,
      assignedToId: staff.id,
      title: 'تجهيز بالونات الهيليوم',
      type: 'PREPARATION',
      status: 'PENDING',
      scheduledAt: new Date(),
    }
  });

  // 2. Overdue Task (Yesterday)
  await prisma.task.create({
    data: {
      jobOrderId: jobOrder.id,
      assignedToId: staff.id,
      title: 'شراء ورد طبيعي للتنسيق',
      type: 'DELIVERY',
      status: 'PENDING',
      scheduledAt: new Date(Date.now() - 86400000),
    }
  });

  // 3. Completed Task
  await prisma.task.create({
    data: {
      jobOrderId: jobOrder.id,
      assignedToId: staff.id,
      title: 'استلام موقع الحفلة',
      type: 'MANUAL',
      status: 'COMPLETED',
      scheduledAt: new Date(Date.now() - 100000000),
    }
  });

  console.log('✅ Added 3 dummy tasks to the staff user!');
  process.exit(0);
}

run().catch(console.error);
