/** Seller details explicitly confirmed by the owner on 29 November 2026.
 * Keep the customer-facing brand separate from the registered invoice issuer.
 * VAT is not charged under the currently confirmed unregistered status.
 * A future status change requires corresponding provider/tax configuration.
 */
export const billingMerchant = {
  brandName: "VastuNord",
  legalName: "Shenoy Gruppen",
  registrationNumber: "936 191 371",
  addressLines: ["Rundtom 99", "1385 Asker", "Norway"],
  countryCode: "NO",
  supportEmail: "contact@vastu.no",
  vatRegistered: false,
};
