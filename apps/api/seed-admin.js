require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

async function fixCustomerProfile() {
  const prisma = new PrismaClient();
  try {
    // Create Customer profile for the test customer (only userId is needed per schema)
    const customerUser = await prisma.user.findUnique({
      where: { phone: '+966500000002' },
    });
    
    if (!customerUser) {
      console.log('❌ Customer user not found');
      return;
    }

    const customer = await prisma.customer.upsert({
      where: { userId: customerUser.id },
      update: {},
      create: {
        userId: customerUser.id,
      },
    });
    console.log('✅ Customer profile created:', JSON.stringify(customer, null, 2));

  } catch (e) {
    console.error('❌ Error:', e.message);
  } finally {
    await prisma.$disconnect();
  }
}

fixCustomerProfile();
