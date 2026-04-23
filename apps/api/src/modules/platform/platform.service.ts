import { appCategories, appRegistry, appSummary, getAppBySlug } from "@stepup/app-registry";
import { getQueueStatus } from "../../lib/queue";
import {
  runBookingPaymentToCalendar,
  runGstFilingToComplianceDraft,
  runInventoryLowStockToPurchaseSuggestion,
  runInvoiceToBooksPosting,
  runLiveChatToDeskEscalation,
  runMailToDeskEscalation,
  runPayrollToBooksPosting
} from "./platform.workflow";

export const platformService = {
  getRegistry() {
    return {
      summary: appSummary,
      categories: appCategories,
      apps: appRegistry
    };
  },
  getApp(slug: string) {
    return getAppBySlug(slug);
  },
  getQueueStatus() {
    return getQueueStatus();
  },

  /* ── Cross-app workflow runners ── */
  async runMailToDeskEscalation(input: { tenantId: string; threadId: string; messageId?: string | null; actorId?: string | null }) {
    return runMailToDeskEscalation(input);
  },
  async runInvoiceToBooksPosting(input: { tenantId: string; invoiceId: string; actorId?: string | null }) {
    return runInvoiceToBooksPosting(input);
  },
  async runPayrollToBooksPosting(input: { tenantId: string; payrollRunId: string; actorId?: string | null }) {
    return runPayrollToBooksPosting(input);
  },
  async runBookingPaymentToCalendar(input: { tenantId: string; checkoutReceiptId: string; actorId?: string | null }) {
    return runBookingPaymentToCalendar(input);
  },
  async runInventoryLowStockToPurchaseSuggestion(input: { tenantId: string; inventoryItemId: string; actorId?: string | null }) {
    return runInventoryLowStockToPurchaseSuggestion(input);
  },
  async runLiveChatToDeskEscalation(input: { tenantId: string; conversationId: string; actorId?: string | null }) {
    return runLiveChatToDeskEscalation(input);
  },
  async runGstFilingToComplianceDraft(input: { tenantId: string; returnId: string; actorId?: string | null }) {
    return runGstFilingToComplianceDraft(input);
  }
};
