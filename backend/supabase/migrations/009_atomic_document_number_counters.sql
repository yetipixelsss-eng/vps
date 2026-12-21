CREATE TABLE IF NOT EXISTS document_number_counters (
  prefix        TEXT NOT NULL,
  document_year INTEGER NOT NULL DEFAULT 0 CHECK (document_year BETWEEN 0 AND 9999),
  last_value    BIGINT NOT NULL CHECK (last_value >= 0),
  PRIMARY KEY (prefix, document_year)
);

WITH existing_numbers AS (
  SELECT
    'RFQ' AS prefix,
    SPLIT_PART(rfq_number, '-', 2)::INTEGER AS document_year,
    SPLIT_PART(rfq_number, '-', 3)::BIGINT AS last_value
  FROM rfqs
  WHERE rfq_number ~ '^RFQ-[0-9]{4}-[0-9]{1,18}$'

  UNION ALL

  SELECT
    'CSR',
    SPLIT_PART(request_number, '-', 2)::INTEGER,
    SPLIT_PART(request_number, '-', 3)::BIGINT
  FROM custom_sourcing_requests
  WHERE request_number ~ '^CSR-[0-9]{4}-[0-9]{1,18}$'

  UNION ALL

  SELECT
    'QTN',
    SPLIT_PART(quotation_number, '-', 2)::INTEGER,
    SPLIT_PART(quotation_number, '-', 3)::BIGINT
  FROM quotations
  WHERE quotation_number ~ '^QTN-[0-9]{4}-[0-9]{1,18}$'

  UNION ALL

  SELECT
    'ORD',
    SPLIT_PART(order_number, '-', 2)::INTEGER,
    SPLIT_PART(order_number, '-', 3)::BIGINT
  FROM orders
  WHERE order_number ~ '^ORD-[0-9]{4}-[0-9]{1,18}$'

  UNION ALL

  SELECT
    'IPC',
    SPLIT_PART(complaint_number, '-', 2)::INTEGER,
    SPLIT_PART(complaint_number, '-', 3)::BIGINT
  FROM ip_complaints
  WHERE complaint_number ~ '^IPC-[0-9]{4}-[0-9]{1,18}$'

  UNION ALL

  SELECT 'SUP', 0, SPLIT_PART(supplier_code, '-', 2)::BIGINT
  FROM suppliers
  WHERE supplier_code ~ '^SUP-[0-9]{1,18}$'

  UNION ALL

  SELECT 'DEV', 0, SPLIT_PART(dev_code, '-', 2)::BIGINT
  FROM development_records
  WHERE dev_code ~ '^DEV-[0-9]{1,18}$'
),
maximum_values AS (
  SELECT prefix, document_year, MAX(last_value) AS last_value
  FROM existing_numbers
  GROUP BY prefix, document_year
)
INSERT INTO document_number_counters (prefix, document_year, last_value)
SELECT prefix, document_year, last_value
FROM maximum_values
ON CONFLICT (prefix, document_year)
DO UPDATE SET last_value = GREATEST(
  document_number_counters.last_value,
  EXCLUDED.last_value
);
