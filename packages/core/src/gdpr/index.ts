/**
 * GDPR / privacy use-case: export or delete customer data, and delete all data
 * for a shop. Backs the Shopify mandatory compliance webhooks and any
 * data-subject request.
 */
export { exportCustomerData, redactCustomerData, redactShopData } from './service';
export type { CustomerDataExport } from './service';
