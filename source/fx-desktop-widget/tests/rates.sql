-- Fixed data for the test API. The second pair and out-of-order inserts
-- expose missing currency filters and use of insertion order as a date.
CREATE TABLE rates (
  base TEXT NOT NULL, quote TEXT NOT NULL, day TEXT NOT NULL,
  rate REAL NOT NULL CHECK(rate > 0),
  PRIMARY KEY (base, quote, day)
) STRICT;
INSERT INTO rates VALUES
 ('EUR','CNY','2026-11-03',8.00),
 ('USD','CNY','2026-11-04',7.00),
 ('EUR','CNY','2026-11-01',7.50),
 ('EUR','CNY','2026-11-02',8.50),
 ('USD','CNY','2026-11-01',6.90);
