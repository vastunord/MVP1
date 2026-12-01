-- Double opt-in needs these columns only. Runtime cannot delete subscribers,
-- rewrite their address or change the recorded request source.
GRANT SELECT (id,email,locale,"consentVersion","requestedAt","confirmedAt","unsubscribedAt","lastAttemptAt"),
  INSERT (id,email,locale,"consentVersion",source,"requestedAt","lastAttemptAt"),
  UPDATE (locale,"consentVersion","requestedAt","lastAttemptAt","confirmedAt","unsubscribedAt")
  ON public."NewsletterSubscriber" TO vastunord_prod_runtime;
GRANT SELECT (key,count,"expiresAt"), INSERT (key,count,"expiresAt"), UPDATE (count), DELETE
  ON public."NewsletterRateBucket" TO vastunord_prod_runtime;
