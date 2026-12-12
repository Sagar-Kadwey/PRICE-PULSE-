import React, { useEffect, useState } from 'react';
import {
  Building2,
  Cookie,
  FileText,
  ReceiptIndianRupee,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Language } from '../types/pricing';
import { Button, Card, Modal, Tabs } from '../components/ui/Primitives';

export type LegalDocTab = 'privacy' | 'terms' | 'cookies' | 'refunds' | 'business';

interface LegalPageProps {
  language: Language;
  initialTab?: LegalDocTab;
  businessName: string;
  onEraseLocalData: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({
  initialTab = 'privacy',
  businessName,
  onEraseLocalData,
}) => {
  const [activeTab, setActiveTab] = useState<LegalDocTab>(initialTab);
  const [confirmErase, setConfirmErase] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-dark-forest">
          Legal, Privacy &amp; DPDP Compliance
        </h1>
        <p className="text-xs sm:text-sm text-dark-forest/70 mt-1">
          Transparent policies aligned with India&apos;s Digital Personal Data Protection Act, 2023
          (DPDP Act), data minimisation principles, and small-business pricing ethics.
        </p>
      </div>

      <Tabs
        items={[
          { id: 'privacy', label: 'Privacy Policy (DPDP)' },
          { id: 'terms', label: 'Terms & Conditions' },
          { id: 'cookies', label: 'Cookie Policy' },
          { id: 'refunds', label: 'Refund Policy' },
          { id: 'business', label: 'Business Details' },
        ]}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as LegalDocTab)}
      />

      {/* PRIVACY POLICY (INDIA DPDP ACT 2023) */}
      {activeTab === 'privacy' && (
        <Card className="space-y-5 text-sm text-dark-forest/85 leading-relaxed">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-deep-teal shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-extrabold text-dark-forest">
                Privacy Policy (India DPDP Act, 2023)
              </h2>
              <p className="text-xs text-dark-forest/70 mt-0.5">
                Last updated: December 2026 · Data Fiduciary: PRICE PULSE Operator ({businessName})
              </p>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">1. Data Minimisation — What We Collect</h3>
            <p>
              We collect only the minimum information required to provide pricing advice:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Store Catalog &amp; Pricing Data (Local Only):</strong> Product names, cost
                prices, selling prices, stock counts, pack sizes, and sales totals you upload or
                enter. These are stored locally in your own browser&apos;s storage. Please do{' '}
                <strong>not</strong> upload customer personal data (such as customer names, phone
                numbers, addresses, or payment details).
              </li>
              <li>
                <strong>Optional Account Sign-In Details:</strong> If you create an Owner or Team
                Member account, we collect only your Name, Work Email, and a securely salted and
                hashed password (`scrypt`). We never store plaintext passwords.
              </li>
              <li>
                <strong>No Hidden Tracking:</strong> We do <strong>not</strong> run Google
                Analytics, Meta Pixel, behavioural ad scripts, or third-party social embeds.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">
              2. Purpose Limitation &amp; Third-Party Services
            </h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Deterministic Pricing Engine:</strong> All profit margins, guardrails, and
                what-if simulations run locally inside your browser.
              </li>
              <li>
                <strong>Optional AI Wording Assistance:</strong> Only if you are signed in and click
                an AI feature (Ask Price Pulse or AI Match Helper), a minimal summary of product
                names and aggregated numbers (never personal customer data) is sent through our
                backend server to the configured AI model to generate plain-language explanations.
              </li>
              <li>
                <strong>Typography Assets:</strong> Web fonts (Manrope &amp; JetBrains Mono) are
                loaded from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`), which may
                receive standard browser connection metadata (IP address and user-agent).
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">
              3. Your Rights Under India&apos;s DPDP Act, 2023
            </h3>
            <p>As a Data Principal under the Digital Personal Data Protection Act, 2023, you have the right to:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Notice &amp; Informed Consent:</strong> Consent is requested clearly before
                account creation or CSV data import and is never pre-ticked.
              </li>
              <li>
                <strong>Right to Access &amp; Correction:</strong> You can view, export (CSV), or
                edit all your catalog and settings data at any time.
              </li>
              <li>
                <strong>Right to Erasure &amp; Withdraw Consent:</strong> You may permanently erase
                all locally stored business data in one click below, or contact our Grievance
                Officer to request deletion of server account records.
              </li>
              <li>
                <strong>Children&apos;s Data:</strong> PRICE PULSE is a B2B commercial tool intended
                strictly for adults (18+) managing a business. We do not knowingly collect data from
                individuals under 18 years of age.
              </li>
            </ul>
          </section>

          <div className="p-4 rounded-2xl bg-cream flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold text-dark-forest">
                Exercise Your Right to Erasure (Local Data)
              </p>
              <p className="text-xs text-dark-forest/70 mt-0.5">
                Permanently deletes your saved products, uploaded CSVs, settings, and decision
                history from this browser.
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() => setConfirmErase(true)}
            >
              Erase Local Data
            </Button>
          </div>
        </Card>
      )}

      {/* TERMS & CONDITIONS */}
      {activeTab === 'terms' && (
        <Card className="space-y-5 text-sm text-dark-forest/85 leading-relaxed">
          <div className="flex items-start gap-3">
            <FileText className="w-6 h-6 text-deep-teal shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-extrabold text-dark-forest">Terms &amp; Conditions</h2>
              <p className="text-xs text-dark-forest/70 mt-0.5">
                Effective: December 2026 · Applicable to PRICE PULSE web application
              </p>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">1. Advisory Tool — Not Financial or Legal Advice</h3>
            <p>
              PRICE PULSE calculates margins, market comparisons, and simulated profit estimates
              strictly from the numbers you provide (or synthetic demo data). All projected revenue
              and profit figures are labelled <strong>Simulated</strong> and are estimates only—real
              customer demand and profits are uncertain. You remain solely responsible for every
              selling price published in your store.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">2. Fair Competition &amp; Non-Coordination</h3>
            <p>
              Advice provided by PRICE PULSE is strictly for your own independent business prices.
              You agree not to use this software to coordinate, fix, or align prices with
              competitors in violation of India&apos;s Competition Act, 2002 or other applicable
              laws.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">3. Permitted Data &amp; Acceptable Use</h3>
            <p>
              You agree to upload only data you have the legal right to use (your own store records,
              permitted public prices, official API feeds, or synthetic datasets). You must not use
              automated scrapers behind logins/paywalls, attempt to bypass authentication or rate
              limits, or upload customer personal data.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">4. Limitation of Liability &amp; Governing Law</h3>
            <p>
              This software is provided &quot;as is&quot; during MVP evaluation without warranties
              of uninterrupted availability or guaranteed profit increases. To the maximum extent
              permitted by law, the operator shall not be liable for indirect or consequential
              business losses arising from pricing decisions. These terms are governed by the laws
              of India.
            </p>
          </section>
        </Card>
      )}

      {/* COOKIE & STORAGE POLICY */}
      {activeTab === 'cookies' && (
        <Card className="space-y-5 text-sm text-dark-forest/85 leading-relaxed">
          <div className="flex items-start gap-3">
            <Cookie className="w-6 h-6 text-deep-teal shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-extrabold text-dark-forest">
                Cookie &amp; Local Storage Policy
              </h2>
              <p className="text-xs text-dark-forest/70 mt-0.5">
                Zero advertising or analytics cookies · Strictly necessary browser storage only
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-brand/10 text-xs text-dark-forest font-medium leading-relaxed">
            <strong>Do you need cookie consent?</strong> PRICE PULSE sets{' '}
            <strong>zero third-party tracking, advertising, or analytics cookies</strong>. Because
            only strictly necessary local storage is used to keep your own product catalog working
            on your device, no intrusive ad-tracking consent wall is required—only clear, honest
            notice.
          </div>

          <div className="overflow-x-auto rounded-2xl border border-light-grey">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream text-dark-forest font-bold">
                <tr>
                  <th className="py-3 px-4">Storage Mechanism</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-grey">
                <tr>
                  <td className="py-3 px-4 font-mono">localStorage (price_pulse_state_v2)</td>
                  <td className="py-3 px-4 font-bold text-emerald-brand">Strictly Necessary</td>
                  <td className="py-3 px-4">
                    Saves your store catalog, settings, and decision history locally in your browser
                    so your work survives page refresh. Never stores passwords or session tokens.
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono">localStorage (price_pulse_privacy_ack)</td>
                  <td className="py-3 px-4 font-bold text-emerald-brand">Strictly Necessary</td>
                  <td className="py-3 px-4">Remembers that you dismissed the privacy notice bar.</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono">In-Memory Session Token</td>
                  <td className="py-3 px-4 font-bold text-emerald-brand">Strictly Necessary</td>
                  <td className="py-3 px-4">
                    Keeps your signed-in session active while the tab is open; automatically clears
                    on sign-out or closing the tab.
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono">Advertising / Analytics Cookies</td>
                  <td className="py-3 px-4 font-bold text-dark-forest/70">None Used</td>
                  <td className="py-3 px-4">We do not set any marketing or behavioural cookies.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* REFUND & CANCELLATION POLICY */}
      {activeTab === 'refunds' && (
        <Card className="space-y-5 text-sm text-dark-forest/85 leading-relaxed">
          <div className="flex items-start gap-3">
            <ReceiptIndianRupee className="w-6 h-6 text-deep-teal shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-extrabold text-dark-forest">
                Refund &amp; Cancellation Policy
              </h2>
              <p className="text-xs text-dark-forest/70 mt-0.5">
                Clear billing and refund terms for free MVP access and future paid plans
              </p>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">1. Current Free MVP Access</h3>
            <p>
              PRICE PULSE is currently offered as a free evaluation / MVP application. No payment
              card or subscription billing is collected inside this version.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-bold text-dark-forest">2. Paid Subscription Cancellation &amp; Refunds</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Cancel Anytime:</strong> For any paid monthly or annual plan introduced in
                the future, you may cancel anytime before your next billing date to stop future
                charges.
              </li>
              <li>
                <strong>7-Day Money-Back Guarantee:</strong> New paid subscribers may request a full
                refund within <strong>7 calendar days</strong> of their initial purchase if the
                service does not meet their store&apos;s needs.
              </li>
              <li>
                <strong>Duplicate or Billing Errors:</strong> Accidental duplicate charges are
                refunded 100% upon verification.
              </li>
              <li>
                <strong>Processing Time:</strong> Approved refunds are issued back to the original
                UPI, card, or bank payment method within <strong>5–7 business days</strong>.
              </li>
            </ul>
          </section>
        </Card>
      )}

      {/* BUSINESS DETAILS & GRIEVANCE OFFICER */}
      {activeTab === 'business' && (
        <Card className="space-y-5 text-sm text-dark-forest/85 leading-relaxed">
          <div className="flex items-start gap-3">
            <Building2 className="w-6 h-6 text-deep-teal shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-extrabold text-dark-forest">
                Business Details &amp; Grievance Officer (India DPDP Act)
              </h2>
              <p className="text-xs text-dark-forest/70 mt-0.5">
                Required statutory business disclosures &amp; privacy contact details
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-brand/15 border border-amber-brand/30 text-xs text-dark-forest leading-relaxed">
            <strong>Before Public Commercial Launch:</strong> Replace the placeholder entity,
            address, and GSTIN fields below with your registered Indian business details and
            verified support email so your statutory disclosures are legally complete.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-cream space-y-1">
              <span className="text-dark-forest/70 font-semibold block">Product / Brand Name</span>
              <strong className="text-sm text-dark-forest">PRICE PULSE</strong>
            </div>
            <div className="p-4 rounded-2xl bg-cream space-y-1">
              <span className="text-dark-forest/70 font-semibold block">Legal Entity Name</span>
              <strong className="text-sm text-dark-forest">
                [Your Registered Business / Proprietorship / Pvt Ltd Name]
              </strong>
            </div>
            <div className="p-4 rounded-2xl bg-cream space-y-1">
              <span className="text-dark-forest/70 font-semibold block">Registered Office Address</span>
              <strong className="text-sm text-dark-forest">
                [Street Address, City, State, PIN Code, India]
              </strong>
            </div>
            <div className="p-4 rounded-2xl bg-cream space-y-1">
              <span className="text-dark-forest/70 font-semibold block">GSTIN / Registration (if applicable)</span>
              <strong className="text-sm text-dark-forest">[GSTIN / Udyam Registration Number]</strong>
            </div>
            <div className="p-4 rounded-2xl bg-cream space-y-1">
              <span className="text-dark-forest/70 font-semibold block">
                DPDP Grievance Officer &amp; Privacy Contact
              </span>
              <strong className="text-sm text-dark-forest">
                Grievance Officer — [Officer Name] · privacy@[yourdomain].in
              </strong>
              <span className="block text-dark-forest/70">
                Response SLA: Within 7 business days (statutory resolution window per DPDP Act).
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-cream space-y-1">
              <span className="text-dark-forest/70 font-semibold block">Support &amp; Billing Contact</span>
              <strong className="text-sm text-dark-forest">support@[yourdomain].in</strong>
              <span className="block text-dark-forest/70">Mon–Fri, 10:00 AM – 6:00 PM IST</span>
            </div>
          </div>
        </Card>
      )}

      {/* Erase Confirmation Modal */}
      <Modal
        open={confirmErase}
        onClose={() => setConfirmErase(false)}
        title="Erase All Local Data?"
        subtitle="This permanently clears your products, uploaded CSVs, settings, and history from this browser."
      >
        <div className="space-y-4">
          <p className="text-sm text-dark-forest">
            Are you sure you want to permanently erase all locally stored PRICE PULSE data on this
            device? This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmErase(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                onEraseLocalData();
                setConfirmErase(false);
              }}
            >
              Yes, Erase All Local Data
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
