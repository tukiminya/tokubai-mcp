import * as cloudflare from "@pulumi/cloudflare";
import * as pulumi from "@pulumi/pulumi";

const platform = new pulumi.StackReference("tukimi/infra/production");
const accountId = platform.requireOutput("cloudflare_account_id") as pulumi.Output<string>;
const zeroTrust = platform.requireOutput("cloudflare_zero_trust") as pulumi.Output<{
  organization_auth_domain: string;
  for_me_policy_id: string;
}>;

const worker = new cloudflare.Worker("worker-tokubai-mcp", {
  accountId,
  logpush: false,
  name: "tokubai-mcp",
  observability: {
    enabled: true,
    headSamplingRate: 1,
    logs: {
      enabled: true,
      headSamplingRate: 1,
      invocationLogs: true,
      persist: true,
    },
  },
  subdomain: {
    enabled: true,
    previewsEnabled: false,
  },
  tags: [],
  tailConsumers: [],
});

const accessApp = new cloudflare.ZeroTrustAccessApplication("zt-access-app-tokubai-mcp", {
  accountId,
  autoRedirectToIdentity: true,
  domain: "tokubai-mcp.tukimi.workers.dev",
  name: "tokubai MCP",
  policies: [
    {
      id: zeroTrust.apply((zt) => zt.for_me_policy_id),
      precedence: 1,
    },
  ],
  oauthConfiguration: {
    enabled: true,
    dynamicClientRegistration: {
      allowAnyOnLocalhost: true,
      allowAnyOnLoopback: true,
      enabled: true,
      allowedUris: [
        "https://oauth-redirect.googleusercontent.com/r/*",
        "https://agent.meta.ai/api/hatch/oauth/callback",
      ],
    },
    grant: {
      sessionDuration: "720h",
      accessTokenLifetime: "15m",
    },
  },
  type: "self_hosted",
});

export const worker_name = worker.name;
export const access_aud = accessApp.aud;
