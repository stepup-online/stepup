export async function attachCustomDomain(siteId: string, domain: string) {
  // Mock DNS verification and SSL provisioning for now
  return { status: "READY", sslStatus: "READY", dnsStatus: "READY" };
}
