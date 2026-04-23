import type { Metadata } from "next";
import { GstInvoiceStudio } from "../../components/gst-invoice-studio";
import { SiteFrame } from "../../components/site-frame";

export const metadata: Metadata = {
  title: "Free GST Invoice Generator — Download PDF Instantly | India",
  description:
    "Create GST-compliant invoices online for free, auto-calculate CGST, SGST, and IGST, and download a PDF instantly.",
  keywords: [
    "gst invoice generator",
    "free gst invoice",
    "gst bill format",
    "gst invoice pdf",
    "online invoice generator india"
  ],
  alternates: {
    canonical: "/gst-invoice"
  }
};

export default function GstInvoicePage() {
  return (
    <SiteFrame>
      <GstInvoiceStudio />
    </SiteFrame>
  );
}
