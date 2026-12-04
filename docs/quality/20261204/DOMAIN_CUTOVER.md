# VastuNord domain cutover

Keep this as the final launch step after the audit and live verification. The site's current address is `https://vastunord-web.vercel.app`. No Vercel domain or Domeneshop DNS records were changed during this review.

## Read-only diagnosis

Both hostnames resolved to Vercel on 4 December 2026. HTTPS returned 404 with Vercel's `DEPLOYMENT_NOT_FOUND`. The protected Vercel API verified both DNS configurations as valid and found neither hostname attached to the `vastunord-web` project. [Protected domain check](https://github.com/vastunord/MVP1/actions/runs/47427827426)

| Host | Current DNS | Planned Vercel assignment |
|---|---|---|
| `vastu.no` | A `216.198.79.1` | Production domain |
| `www.vastu.no` | CNAME `6a8b368cd2329fdd.vercel-dns-017.com.` | Permanent HTTPS redirect to `https://vastu.no` |
| Mail for `vastu.no` | MX `10 mx.domeneshop.no.` | Keep existing mail routing |

Domeneshop remains authoritative through `ns1.hyp.net`, `ns2.hyp.net` and `ns3.hyp.net`. Vercel currently accepts the published web records. Its API can also recommend alternate A addresses. The values shown in the project's Domains screen after attachment are the ones to use for any requested updates. [Vercel custom domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain)

## Final launch sequence

1. Prepare the application cutover with the protected release workflow. Update both localized canonical URLs, sitemap, authentication and trusted mutation origins, Production render origin, Turnstile, links in new transactional mail, and new contact QR codes. Keep old private viewers and management links reachable on `vastunord-web.vercel.app` until all outstanding grants expire. Test both hosts explicitly while old links remain valid. Session cookies are host-specific. Keep the operator path protected and the current rendering gate in place. [Existing launch plan](ROADMAP.md)
2. In Vercel, open the Vastu Nord team, project **vastunord-web**, then **Settings → Domains**. Add `vastu.no` to Production. Add `www.vastu.no` and configure a permanent 308 redirect to `vastu.no`. If Vercel reports that another project or account owns either hostname, confirm that ownership with the domain administrator and use the verification TXT record shown in that project dashboard. [Vercel redirects](https://vercel.com/docs/domains/working-with-domains/deploying-and-redirecting)
3. Open **Domeneshop → Mine domener → vastu.no → DNS-pekere** only if Vercel asks for a change. Use the root row for the A record and the `www` row for the CNAME. Copy exactly the required record values from Vercel. Preserve MX, SPF, DKIM and DMARC, the nameservers, and any sender verification records. [Domeneshop DNS help](https://domene.shop/faq?section=7)
4. Keep the current verified origin active until the reviewed source and settings are staged together. When switching the application, set Production `BETTER_AUTH_URL=https://vastu.no` with the corresponding reviewed trusted-origin changes. Add `vastu.no` to the existing Turnstile widget and retain the old host during the transition. Register `https://vastu.no/api/auth/callback/google` with the existing Google OAuth client if operator Google sign-in is used. Keep the verified `vastu.no` sender and `contact@vastu.no` recipient. [Turnstile hostname management](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/) · [Google OAuth redirect setup](https://developers.google.com/identity/protocols/oauth2/web-server)
5. Verify public DNS and TLS, apex responses with the expected deployment, the `www` 308 with path and query retained, both language routes, Contact and newsletter mail, operator sign-in, and old and new private links on fresh sessions. Keep the prior ready revision as the application rollback and record the original DNS. Change public indexing only following the owner's launch decision.
