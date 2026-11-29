-- Apply only after the reviewed live accounting migration.
GRANT SELECT, INSERT ON "BillingAgreement","BillingCharge","BillingWebhook","PaidRenderReservation" TO vastunord_prod_runtime;
GRANT UPDATE ("state","checkoutId","agreementRef") ON "BillingAgreement" TO vastunord_prod_runtime;
GRANT UPDATE ("state","providerRef","capturedAmount","refundedAmount") ON "BillingCharge" TO vastunord_prod_runtime;
GRANT SELECT ON "AccountRenderUsage" TO vastunord_prod_runtime;
