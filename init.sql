CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  price NUMERIC(10,2) NOT NULL,
  stock INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE carts (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cart_items (
  id SERIAL PRIMARY KEY,
  cart_id INT REFERENCES carts(id),
  product_id INT REFERENCES products(id),
  quantity INT DEFAULT 1
);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  total NUMERIC(10,2) NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INT REFERENCES orders(id),
  product_id INT REFERENCES products(id),
  quantity INT,
  price NUMERIC(10,2)
);

-- Users
INSERT INTO users (username, email, password_hash) VALUES
('alice', 'alice@example.com', 'dummyhash'),
('bob', 'bob@example.com', 'dummyhash');

-- Products
INSERT INTO products (name, description, price, stock) VALUES
('Smartphone', 'Modernes Smartphone mit großem Display', 699.99, 50),
('Laptop', 'Leistungsstarker Laptop für Profis', 1299.00, 30),
('Kopfhörer', 'Kabellose Kopfhörer mit Noise-Cancelling', 199.99, 100);

-- Carts
INSERT INTO carts (user_id) VALUES
(1),  -- Alice's cart
(2);  -- Bob's cart

-- Cart Items
INSERT INTO cart_items (cart_id, product_id, quantity) VALUES
(1, 1, 1),  -- Alice hat 1 Smartphone im Warenkorb
(1, 3, 2),  -- Alice hat 2 Kopfhörer im Warenkorb
(2, 2, 1);  -- Bob hat 1 Laptop im Warenkorb

-- Orders
INSERT INTO orders (user_id, total, status) VALUES
(1, 1099.97, 'pending'), -- Alice hat eine Bestellung im Status "pending"
(2, 1299.00, 'shipped'); -- Bob hat eine Bestellung im Status "shipped"

-- Order Items
INSERT INTO order_items (order_id, product_id, quantity, price) VALUES
(1, 1, 1, 699.99),
(1, 3, 2, 199.99),
(2, 2, 1, 1299.00);