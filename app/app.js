const express = require('express');
const { Pool } = require('pg');
const { NodeSDK } = require('@opentelemetry/sdk-node');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
const { Resource } = require('@opentelemetry/resources');
const { SemanticResourceAttributes } = require('@opentelemetry/semantic-conventions');
const { trace, context } = require('@opentelemetry/api');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const traceExporter = new OTLPTraceExporter({ url: 'http://otel-collector:4318/v1/traces' });
const sdk = new NodeSDK({
  resource: new Resource({ [SemanticResourceAttributes.SERVICE_NAME]: 'ecommerce-app' }),
  traceExporter,
  instrumentations: [getNodeAutoInstrumentations()],
});

async function startApp() {
  try {
    await sdk.start();
    console.log('OpenTelemetry SDK started');

    const app = express();
    app.use(express.json());

    // User Registrierung (einfach)
    app.post('/users', async (req, res) => {
      const tracer = trace.getTracer('ecommerce-app');
      await context.with(trace.setSpan(context.active(), tracer.startSpan('create-user')), async () => {
        const span = trace.getSpan(context.active());
        try {
          const { username, email, password_hash } = req.body;
          if (!username || !email || !password_hash) {
            return res.status(400).send('username, email and password_hash required');
          }

          const result = await pool.query(
            'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING *',
            [username, email, password_hash]
          );
          span.addEvent('User created');
          res.status(201).json(result.rows[0]);
        } catch (err) {
          span.recordException(err);
          res.status(500).send('Error creating user');
        } finally {
          span.end();
        }
      });
    });

    // Neuer Endpoint: Alle User abrufen
    app.get('/users', async (req, res) => {
      const tracer = trace.getTracer('ecommerce-app');
      await context.with(trace.setSpan(context.active(), tracer.startSpan('get-users')), async () => {
        const span = trace.getSpan(context.active());
        try {
          const result = await pool.query('SELECT id, username, email, created_at FROM users');
          span.addEvent('Fetched users from DB');
          res.json(result.rows);
        } catch (err) {
          span.recordException(err);
          res.status(500).send('Error fetching users');
        } finally {
          span.end();
        }
      });
    });

    // 1. Produktübersicht
    app.get('/products', async (req, res) => {
      const tracer = trace.getTracer('ecommerce-app');
      await context.with(trace.setSpan(context.active(), tracer.startSpan('get-products')), async () => {
        const span = trace.getSpan(context.active());
        try {
          const result = await pool.query('SELECT * FROM products');
          span.addEvent('Fetched products from DB');
          res.json(result.rows);
        } catch (err) {
          span.recordException(err);
          res.status(500).send('Error fetching products');
        } finally {
          span.end();
        }
      });
    });

    // 2. Produktdetails
    app.get('/products/:id', async (req, res) => {
      const tracer = trace.getTracer('ecommerce-app');
      await context.with(trace.setSpan(context.active(), tracer.startSpan('get-product-detail')), async () => {
        const span = trace.getSpan(context.active());
        try {
          const { id } = req.params;
          const result = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
          if (result.rows.length === 0) {
            res.status(404).send('Product not found');
          } else {
            span.addEvent('Fetched product detail from DB');
            res.json(result.rows[0]);
          }
        } catch (err) {
          span.recordException(err);
          res.status(500).send('Error fetching product detail');
        } finally {
          span.end();
        }
      });
    });

    // 3. Warenkorb hinzufügen
    app.post('/cart', async (req, res) => {
      const tracer = trace.getTracer('ecommerce-app');
      await context.with(trace.setSpan(context.active(), tracer.startSpan('add-to-cart')), async () => {
        const span = trace.getSpan(context.active());
        try {
          const { user_id, product_id, quantity } = req.body;
          if (!user_id || !product_id || !quantity) {
            return res.status(400).send('user_id, product_id and quantity required');
          }

          let cartRes = await pool.query('SELECT * FROM carts WHERE user_id = $1', [user_id]);
          let cart;
          if (cartRes.rows.length === 0) {
            const insertCart = await pool.query('INSERT INTO carts(user_id) VALUES ($1) RETURNING *', [user_id]);
            cart = insertCart.rows[0];
          } else {
            cart = cartRes.rows[0];
          }

          const itemRes = await pool.query('SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2', [cart.id, product_id]);
          if (itemRes.rows.length === 0) {
            await pool.query('INSERT INTO cart_items(cart_id, product_id, quantity) VALUES ($1, $2, $3)', [cart.id, product_id, quantity]);
          } else {
            await pool.query('UPDATE cart_items SET quantity = quantity + $1 WHERE id = $2', [quantity, itemRes.rows[0].id]);
          }

          span.addEvent('Added product to cart');
          res.send('Product added to cart');
        } catch (err) {
          span.recordException(err);
          res.status(500).send('Error adding to cart');
        } finally {
          span.end();
        }
      });
    });

    // 4. Bestellung abschicken
    app.post('/order', async (req, res) => {
      const tracer = trace.getTracer('ecommerce-app');
      await context.with(trace.setSpan(context.active(), tracer.startSpan('create-order')), async () => {
        const span = trace.getSpan(context.active());
        try {
          const { user_id } = req.body;
          if (!user_id) return res.status(400).send('user_id required');

          const cartRes = await pool.query('SELECT * FROM carts WHERE user_id = $1', [user_id]);
          if (cartRes.rows.length === 0) return res.status(404).send('No cart found');
          const cart = cartRes.rows[0];

          const itemsRes = await pool.query(
            'SELECT ci.*, p.price FROM cart_items ci JOIN products p ON ci.product_id = p.id WHERE ci.cart_id = $1',
            [cart.id]
          );
          if (itemsRes.rows.length === 0) return res.status(404).send('Cart empty');

          const total = itemsRes.rows.reduce((sum, item) => sum + item.price * item.quantity, 0);

          const orderRes = await pool.query(
            'INSERT INTO orders(user_id, total, status) VALUES ($1, $2, $3) RETURNING *',
            [user_id, total, 'pending']
          );
          const order = orderRes.rows[0];

          for (const item of itemsRes.rows) {
            await pool.query(
              'INSERT INTO order_items(order_id, product_id, quantity, price) VALUES ($1, $2, $3, $4)',
              [order.id, item.product_id, item.quantity, item.price]
            );
          }

          await pool.query('DELETE FROM cart_items WHERE cart_id = $1', [cart.id]);

          span.addEvent('Order created');
          res.json(order);
        } catch (err) {
          span.recordException(err);
          res.status(500).send('Error creating order');
        } finally {
          span.end();
        }
      });
    });

    // 5. Bestellübersicht
    app.get('/order/:id', async (req, res) => {
      const tracer = trace.getTracer('ecommerce-app');
      await context.with(trace.setSpan(context.active(), tracer.startSpan('get-order')), async () => {
        const span = trace.getSpan(context.active());
        try {
          const { id } = req.params;
          const orderRes = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
          if (orderRes.rows.length === 0) {
            return res.status(404).send('Order not found');
          }
          const order = orderRes.rows[0];
          const itemsRes = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [id]);

          span.addEvent('Fetched order and items');
          res.json({ order, items: itemsRes.rows });
        } catch (err) {
          span.recordException(err);
          res.status(500).send('Error fetching order');
        } finally {
          span.end();
        }
      });
    });

    app.listen(8080, '0.0.0.0', () => {
      console.log('E-Commerce app running on http://localhost:8081');
    });

    process.on('SIGTERM', async () => {
      try {
        await sdk.shutdown();
        console.log('SDK shutdown complete');
        setTimeout(() => process.exit(0), 100);
      } catch (err) {
        console.error('SDK shutdown error', err);
        process.exit(1);
      }
    });
  } catch (err) {
    console.error('Error starting app:', err);
  }
}

startApp();