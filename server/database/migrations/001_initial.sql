CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL, email VARCHAR(254) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL,
  business_name VARCHAR(160) NOT NULL DEFAULT '', business_email VARCHAR(254) NOT NULL DEFAULT '',
  business_address VARCHAR(800) NOT NULL DEFAULT '', business_phone VARCHAR(50) NOT NULL DEFAULT '',
  tax_number VARCHAR(60) NOT NULL DEFAULT '', currency CHAR(3) NOT NULL DEFAULT 'INR',
  next_invoice INT UNSIGNED NOT NULL DEFAULT 1,
  mcp_key_hash BINARY(32) UNIQUE, mcp_last_used DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS clients (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id INT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL, company_name VARCHAR(160) NOT NULL DEFAULT '', email VARCHAR(254),
  phone VARCHAR(50) NOT NULL DEFAULT '', billing_address VARCHAR(800) NOT NULL DEFAULT '', tax_number VARCHAR(60) NOT NULL DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY client_workspace (user_id,id), UNIQUE KEY client_email (user_id,email), KEY client_name (user_id,name),
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS invoices (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_id INT UNSIGNED NOT NULL, client_id INT UNSIGNED NOT NULL,
  invoice_number VARCHAR(30) NOT NULL, issue_date DATE NOT NULL, due_date DATE NOT NULL, currency CHAR(3) NOT NULL,
  subtotal DECIMAL(18,2) NOT NULL, tax_rate DECIMAL(5,2) NOT NULL, tax_amount DECIMAL(18,2) NOT NULL,
  discount DECIMAL(18,2) NOT NULL, total DECIMAL(18,2) NOT NULL,
  status ENUM('draft','sent','paid','cancelled') NOT NULL DEFAULT 'draft', notes TEXT NOT NULL,
  payment_date DATE NULL, public_token CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE,
  source ENUM('manual','mcp') NOT NULL, business_snapshot JSON NOT NULL, client_snapshot JSON NOT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1, request_key VARCHAR(80) NULL, request_hash CHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY number_by_user (user_id,invoice_number), UNIQUE KEY create_request (user_id,request_key),
  KEY invoice_status (user_id,status,due_date), KEY invoice_date (user_id,issue_date), KEY invoice_due (user_id,due_date),
  FOREIGN KEY (user_id) REFERENCES users(id), FOREIGN KEY (user_id,client_id) REFERENCES clients(user_id,id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS invoice_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, invoice_id INT UNSIGNED NOT NULL, description VARCHAR(500) NOT NULL,
  quantity DECIMAL(10,3) NOT NULL, unit_price DECIMAL(14,2) NOT NULL, amount DECIMAL(18,2) NOT NULL,
  FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, invoice_id INT UNSIGNED NOT NULL, amount DECIMAL(18,2) NOT NULL,
  payment_method VARCHAR(60) NOT NULL, payment_date DATE NOT NULL, reference_number VARCHAR(120) NOT NULL DEFAULT '',
  notes VARCHAR(1000) NOT NULL DEFAULT '', request_key VARCHAR(80) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY payment_request (invoice_id,request_key),
  KEY payment_month (payment_date), FOREIGN KEY (invoice_id) REFERENCES invoices(id)
) ENGINE=InnoDB;
