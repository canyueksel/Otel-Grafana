const axios = require('axios');

const BASE_URL = 'http://localhost:8081';

// Beispiel-Benutzer-IDs und Produkt-IDs (kannst du anpassen)
const userIds = [1, 2];
const productIds = [1, 2, 3];

// Hilfsfunktion für zufälliges Warten
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function simulateUserActivity() {
  while (true) {
    try {
      // 1. Produktübersicht abfragen
      console.log('Fetch products');
      await axios.get(`${BASE_URL}/products`);

      // 2. Produktdetails zufällig abfragen
      const randomProductId = productIds[Math.floor(Math.random() * productIds.length)];
      console.log(`Fetch product details for product ${randomProductId}`);
      await axios.get(`${BASE_URL}/products/${randomProductId}`);

      // 3. Zufällig einen User nehmen und Produkt in den Warenkorb legen
      const randomUserId = userIds[Math.floor(Math.random() * userIds.length)];
      const quantity = Math.floor(Math.random() * 3) + 1; // 1-3 Stück
      console.log(`Add product ${randomProductId} to cart for user ${randomUserId}`);
      await axios.post(`${BASE_URL}/cart`, {
        user_id: randomUserId,
        product_id: randomProductId,
        quantity
      });

      // 4. Manchmal Bestellung abschicken (ca. 50% Chance)
      if (Math.random() > 0.5) {
        console.log(`Create order for user ${randomUserId}`);
        const orderRes = await axios.post(`${BASE_URL}/order`, {
          user_id: randomUserId
        });
        const orderId = orderRes.data.id;
        console.log(`Fetch order summary for order ${orderId}`);
        await axios.get(`${BASE_URL}/order/${orderId}`);
      }

      // Warte zwischen 1-5 Sekunden bis zum nächsten "User-Event"
      await sleep(Math.floor(Math.random() * 4000) + 1000);

    } catch (err) {
      console.error('Error in simulation:', err.message);
    }
  }
}

simulateUserActivity();
