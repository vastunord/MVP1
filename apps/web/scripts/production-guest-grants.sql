GRANT SELECT, INSERT ON "GuestStudioSession" TO vastunord_prod_runtime;
GRANT SELECT, INSERT ("jobId","sessionHash","ipHash"),
  UPDATE ("emailHash","receiptHash","receiptExpiresAt","supportCopy","deliveredAt") ON "GuestStudioAttempt" TO vastunord_prod_runtime;
