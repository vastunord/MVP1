GRANT SELECT, UPDATE (id) ON "RetailSupplierBudget" TO vastunord_prod_runtime;
GRANT SELECT, INSERT ("jobId","budgetId","reservedMicrousd"), UPDATE (state,"settledMicrousd") ON "RetailSupplierAttempt" TO vastunord_prod_runtime;
GRANT UPDATE ("providerCustomerId") ON "BillingAgreement" TO vastunord_prod_runtime;
GRANT UPDATE ("receiptUrl") ON "BillingCharge" TO vastunord_prod_runtime;
