const axios = require('axios').default || require('axios');

async function testApiFlow() {
  try {
    console.log('1. Customer Login...');
    const customerLogin = await axios.post('http://localhost:3000/api/v1/auth/customer/email/login', {
      email: 'customer@test.com',
      password: 'Test1234!'
    });
    
    const customerToken = customerLogin.data.accessToken;
    console.log('✅ Customer logged in successfully.');
    console.log('Token:', customerToken.substring(0, 10) + '...', 'Length:', customerToken.length);

    // decode part
    const payloadBuffer = Buffer.from(customerToken.split('.')[1], 'base64');
    console.log('Decoded Payload:', payloadBuffer.toString());

    console.log('\n2. Creating an Order...');
    const orderData = {
      type: "STANDARD",
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      deliveryAddress: "Riyadh, Saudi Arabia"
    };

    let order;
    try {
      const orderResponse = await axios.post('http://localhost:3000/api/v1/orders', orderData, {
        headers: { Authorization: `Bearer ${customerToken}` }
      });
      order = orderResponse.data;
      console.log('✅ Order created successfully:', order.id);
    } catch (e) {
      console.log('❌ Failed to create order:', e.response?.data || e.message);
      return;
    }

    console.log('\n3. Admin Login...');
    const adminLogin = await axios.post('http://localhost:3000/api/v1/auth/admin/login', {
      email: 'testadmin@palloncino.com',
      password: 'Palloncino2026Strong!'
    });
    const adminToken = adminLogin.data.accessToken;
    console.log('✅ Admin logged in successfully.');

    console.log('\n4. Admin fetching orders...');
    const fetchResponse = await axios.get('http://localhost:3000/api/v1/orders', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log(`✅ Admin fetched ${fetchResponse.data.length || fetchResponse.data.data?.length} orders.`);

  } catch (error) {
    console.error('❌ Error in flow:', error.response?.data || error.message);
  }
}

testApiFlow();
