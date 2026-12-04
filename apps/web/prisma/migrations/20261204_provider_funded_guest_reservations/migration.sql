-- Provider-funded guest renders retain cost reservations without a local funding campaign.
ALTER TABLE "RetailSupplierAttempt" ALTER COLUMN "budgetId" DROP NOT NULL;
