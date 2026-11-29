// Production accounts use one origin for cookies, Google callbacks and recovery.
// Redirect page navigation before the visitor enters credentials. This does not
// authorize deployment hosts to make authentication or other API requests.
export const productionAccountOrigin = "https://vastunord-web.vercel.app";

const deploymentHost = /^vastunord(?:-web)?-[a-z0-9-]+-vastu-nord\.vercel\.app$/;
const accountPage = /^\/(?:en\/)?(?:login|signup|forgot-password|reset-password|verify-email|onboarding)\/?$/;

export function canonicalAccountNavigation(
  input: Pick<URL, "protocol" | "port" | "hostname" | "pathname" | "search" | "hash">,
  method: string,
  env: Record<string, string | undefined> = process.env,
): URL | null {
  if (
    env.APP_ENV !== "production" || env.VERCEL_ENV !== "production" ||
    !["GET", "HEAD"].includes(method) || input.protocol !== "https:" ||
    input.port || !deploymentHost.test(input.hostname) ||
    !(accountPage.test(input.pathname) || /^\/app(?:\/|$)/.test(input.pathname))
  ) return null;

  const destination = new URL(productionAccountOrigin);
  // Set the path on a fixed origin instead of resolving a user-supplied URL.
  // Preserve the recovery token and locale; Studio validates returnTo itself.
  destination.pathname = input.pathname;
  destination.search = input.search;
  destination.hash = input.hash;
  return destination;
}
