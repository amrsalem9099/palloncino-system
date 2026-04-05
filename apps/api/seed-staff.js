/**
 * ╔══════════════════════════════════════════════════════╗
 * ║   Palloncino — Admin & Staff Seed Script             ║
 * ║   Run from: apps/api/                                ║
 * ║   Command : node seed-staff.js                       ║
 * ╚══════════════════════════════════════════════════════╝
 */

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const ACCOUNTS = [
  {
    name: 'مدير النظام',
    email: 'admin@palloncino.sa',
    phone: '+966500000001',
    password: 'Admin@12345',
    role: 'ADMIN',
  },
  {
    name: 'موظف التجهيز',
    email: 'staff@palloncino.sa',
    phone: '+966500000010',
    password: 'Staff@12345',
    role: 'EMPLOYEE',
  },
];

async function seed() {
  const prisma = new PrismaClient();

  try {
    console.log('\n🚀 بدء إنشاء الحسابات الافتراضية...\n');

    for (const account of ACCOUNTS) {
      const passwordHash = await bcrypt.hash(account.password, 12);

      const user = await prisma.user.upsert({
        where: { phone: account.phone },
        update: { passwordHash, name: account.name, email: account.email },
        create: {
          name: account.name,
          email: account.email,
          phone: account.phone,
          passwordHash,
          role: account.role,
          status: 'ACTIVE',
          isPhoneVerified: true,
        },
      });

      console.log(`✅ [${account.role}] تم إنشاء/تحديث الحساب:`);
      console.log(`   📧 البريد الإلكتروني : ${account.email}`);
      console.log(`   🔑 كلمة المرور       : ${account.password}`);
      console.log(`   🆔 المعرف (ID)        : ${user.id}`);
      console.log('');
    }

    console.log('🎉 تم إنشاء جميع الحسابات بنجاح!');
    console.log('\n📱 لتسجيل الدخول في التطبيق استخدم:');
    console.log('   البريد : admin@palloncino.sa');
    console.log('   الرمز  : Admin@12345');

  } catch (e) {
    console.error('❌ خطأ:', e.message);
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}

seed();
