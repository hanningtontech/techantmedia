import { Link } from "wouter";
import { TechMediaLayout } from "@/components/tech-media/TechMediaLayout";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";

const CONTACT_EMAIL = "hanningtonkuria5@gmail.com";
const LAST_UPDATED = "23 December 2026";

const sectionClass = "rounded-xl border border-white/10 bg-[#161B26] p-5 sm:p-7";
const headingClass = "text-lg font-semibold text-white sm:text-xl";
const bodyClass = "mt-3 space-y-3 text-sm leading-relaxed text-zinc-300 sm:text-[0.9375rem]";
const linkClass = "text-[#D4A853] underline-offset-4 hover:underline";

export default function PrivacyPolicyPage() {
  return (
    <TechMediaLayout>
      <div className="bg-[#0A0D12]">
        <section className="border-b border-white/10">
          <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#D4A853]">TechantMedia · Nairobi, Kenya</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">Privacy Policy</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              This policy explains what information TechantMedia collects when you use{" "}
              <a href="https://techantmedia.com" className={linkClass}>
                techantmedia.com
              </a>
              , how we use it, and the choices you have.
            </p>
            <p className="mt-3 text-xs text-zinc-500">Last updated: {LAST_UPDATED}</p>
          </div>
        </section>

        <section className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <div className={sectionClass}>
            <h2 className={headingClass}>1. Information we collect</h2>
            <div className={bodyClass}>
              <p>We only collect information you choose to give us, plus basic technical data needed to run the site:</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-white">Shoot Briefs:</strong> your name, phone number or email, shoot type,
                  preferred date, location, budget range, your shoot idea, and any inspo photos or notes you attach.
                </li>
                <li>
                  <strong className="text-white">Quick Notes (Talk to us):</strong> your name, phone number or email, and
                  your message.
                </li>
                <li>
                  <strong className="text-white">Client accounts &amp; galleries:</strong> your sign-up details (such as
                  name and email), gallery selections, reviews, and storage or renewal requests.
                </li>
                <li>
                  <strong className="text-white">Payments:</strong> when you confirm an M-Pesa payment, the name, phone
                  number, amount, M-Pesa confirmation code, and payment purpose you submit. We do not collect or store card
                  details or M-Pesa PINs.
                </li>
                <li>
                  <strong className="text-white">Ad &amp; visit attribution:</strong> if you arrive from an ad or campaign
                  link, we keep the campaign tags in that link (such as <code>utm_source</code>,{" "}
                  <code>utm_campaign</code>, and the Google Ads click ID <code>gclid</code>) for your browsing session, so we
                  know which campaign brought your inquiry.
                </li>
              </ul>
            </div>
          </div>

          <div className={sectionClass}>
            <h2 className={headingClass}>2. How we use your information</h2>
            <div className={bodyClass}>
              <ul className="list-disc space-y-2 pl-5">
                <li>To respond to your inquiry and communicate about bookings, availability, and shoot planning.</li>
                <li>To deliver client galleries, proofs, and finished photos or videos.</li>
                <li>To prepare quotes, invoices, and confirm payments.</li>
                <li>To measure how our website and advertising perform, and to improve our services.</li>
              </ul>
              <p>We do not sell your personal information.</p>
            </div>
          </div>

          <div className={sectionClass}>
            <h2 className={headingClass}>3. Cookies, analytics &amp; advertising</h2>
            <div className={bodyClass}>
              <p>
                We use Google Analytics to understand how visitors use the site (for example, pages viewed and general
                device or location information), and Google Ads conversion tracking to measure whether ads lead to
                inquiries such as Shoot Briefs, Quick Notes, or WhatsApp chats. These services use cookies and similar
                technologies.
              </p>
              <p>
                You can control or delete cookies in your browser settings, and you can opt out of Google Analytics with
                the{" "}
                <a
                  href="https://tools.google.com/dlpage/gaoptout"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  Google Analytics Opt-out Browser Add-on
                </a>
                . Learn more in{" "}
                <a
                  href="https://policies.google.com/technologies/partner-sites"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  how Google uses information from sites that use its services
                </a>
                .
              </p>
            </div>
          </div>

          <div className={sectionClass}>
            <h2 className={headingClass}>4. Third-party services we use</h2>
            <div className={bodyClass}>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-white">Google Firebase</strong> — website hosting, client sign-in, and secure
                  storage of inquiries and account data.
                </li>
                <li>
                  <strong className="text-white">Backblaze B2 &amp; Cloudflare</strong> — storage and fast, cached delivery
                  of photos and videos.
                </li>
                <li>
                  <strong className="text-white">Google Analytics &amp; Google Ads</strong> — analytics and ad conversion
                  measurement, as described above.
                </li>
                <li>
                  <strong className="text-white">WhatsApp</strong> — if you message us on WhatsApp, that conversation is
                  handled under WhatsApp&apos;s own privacy policy.
                </li>
                <li>
                  <strong className="text-white">M-Pesa</strong> — payments are processed by Safaricom M-Pesa (Till{" "}
                  <span className="font-mono text-zinc-100">{MPESA_PAYMENT.tillNumber}</span>, {MPESA_PAYMENT.businessName}).
                </li>
              </ul>
              <p>These providers process data on our behalf or under their own terms, and only as needed to provide their service.</p>
            </div>
          </div>

          <div className={sectionClass}>
            <h2 className={headingClass}>5. Data retention</h2>
            <div className={bodyClass}>
              <p>
                We keep inquiry, booking, invoice, and payment records for as long as needed to deliver your services and
                for reasonable business and legal record-keeping. Client gallery files are kept for the storage period
                agreed with you. Campaign attribution is kept only for your browsing session in your browser, together with
                the inquiry you submit. When data is no longer needed, we delete it or anonymise it.
              </p>
            </div>
          </div>

          <div className={sectionClass}>
            <h2 className={headingClass}>6. Your choices &amp; deleting your data</h2>
            <div className={bodyClass}>
              <p>
                You can ask to see, correct, or delete the personal information we hold about you, or ask us to stop
                contacting you. Email{" "}
                <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
                  {CONTACT_EMAIL}
                </a>{" "}
                from the address you used, or include the phone number you contacted us with, and we will respond within a
                reasonable time.
              </p>
            </div>
          </div>

          <div className={sectionClass}>
            <h2 className={headingClass}>7. Changes &amp; contact</h2>
            <div className={bodyClass}>
              <p>We may update this policy from time to time. The date at the top shows when it was last updated.</p>
              <p>
                TechantMedia · Nairobi, Kenya ·{" "}
                <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
                  {CONTACT_EMAIL}
                </a>
              </p>
              <p>
                <Link href="/contact" className={linkClass}>
                  Describe your shoot
                </Link>
              </p>
            </div>
          </div>
        </section>
      </div>
    </TechMediaLayout>
  );
}
