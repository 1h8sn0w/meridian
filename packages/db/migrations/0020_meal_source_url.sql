ALTER TABLE "meal" ADD COLUMN "source_url" text CONSTRAINT "meal_source_url_https" CHECK ("source_url" ~ '^https://[a-z0-9.-]+\.[a-z]{2,}(/\S*)?$');
