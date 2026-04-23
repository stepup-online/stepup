import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";
import { StoreClient } from "./store-client";
import { env } from "../../../lib/env";

async function getStoreData() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("stepup_session")?.value;
  const tenantId = cookieStore.get("stepup_tenant")?.value;

  if (!sessionToken || !tenantId) {
    redirect("/login");
  }

  const [productsRes, ordersRes] = await Promise.all([
    fetch(`${env.API_ORIGIN}/api/v1/store/products`, {
      headers: { cookie: `stepup_session=${sessionToken}; stepup_tenant=${tenantId}` },
      cache: "no-store"
    }),
    fetch(`${env.API_ORIGIN}/api/v1/store/orders`, {
      headers: { cookie: `stepup_session=${sessionToken}; stepup_tenant=${tenantId}` },
      cache: "no-store"
    })
  ]);

  if (!productsRes.ok || !ordersRes.ok) {
    throw new Error("Failed to load store data");
  }

  return {
    products: await productsRes.json(),
    orders: await ordersRes.json(),
    tenantId
  };
}

export default async function StorePage() {
  const data = await getStoreData();

  return (
    <SiteFrame activeModule="Store">
      <section className="container container-wide">
        <header className="hero" style={{ paddingBottom: "2rem" }}>
          <h1 className="hero-title">StepUp Store</h1>
          <p className="hero-subtitle">Manage products, inventory, and online orders.</p>
        </header>

        <StoreClient
          initialProducts={data.products}
          initialOrders={data.orders}
          tenantId={data.tenantId}
        />
      </section>
    </SiteFrame>
  );
}
