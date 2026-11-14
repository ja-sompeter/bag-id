import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How BAG ID handles account, luggage and contact-form data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="14 November 2026"
      intro="BAG ID exists to help a stranger return your luggage without learning more about you than necessary. This policy explains what we store and who can see it."
    >
      <section>
        <h2>1. Who is responsible</h2>
        <p className="mt-2">
          The operator of BAG ID, a student company in the Slovak Republic, is the controller of the personal data
          described here. Contact: <a href="mailto:privacy@bagid.sk">privacy@bagid.sk</a>.
        </p>
      </section>

      <section>
        <h2>2. What we collect</h2>
        <ul>
          <li>
            <strong>Account data:</strong> name, email address, password hash, phone number and alternative contact if
            you add them.
          </li>
          <li>
            <strong>Luggage data:</strong> luggage name, type, brand, colour, size, description, distinguishing
            features, optional photos and travel details you choose to enter.
          </li>
          <li>
            <strong>Contact messages:</strong> the name, email address and message a finder sends through a public
            profile, plus a hashed, salted version of the sender&apos;s IP address used for spam limits.
          </li>
          <li>
            <strong>Technical data:</strong> authentication session cookies and standard server logs needed to run and
            protect the service.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. What is public</h2>
        <p className="mt-2">
          A public luggage profile is visible to anyone with the tag link. It only shows fields you enabled in your
          privacy settings. Email and phone start private. If you enable them, they become public on that profile.
        </p>
        <p className="mt-2">
          Public profiles are marked <code>noindex</code>, so search engines are asked not to index them. That is a
          request, not a guarantee about third-party services.
        </p>
      </section>

      <section>
        <h2>4. Why we process it</h2>
        <ul>
          <li>To provide the service you signed up for (performance of a contract).</li>
          <li>To publish the profile content you choose to publish (consent, withdrawable in your settings).</li>
          <li>To prevent spam, abuse and unauthorised access (legitimate interest).</li>
          <li>To comply with legal obligations.</li>
        </ul>
      </section>

      <section>
        <h2>5. Who processes it</h2>
        <p className="mt-2">
          Data is stored with Supabase (PostgreSQL database, authentication and file storage) and the application is
          hosted on Vercel. If email notifications are enabled by the operator, message details are passed to the
          configured email provider for delivery. These providers process data on our behalf.
        </p>
        <p className="mt-2">
          We do not sell personal data and we do not use advertising or analytics trackers.
        </p>
      </section>

      <section>
        <h2>6. How long we keep it</h2>
        <p className="mt-2">
          Account, luggage and message data are kept while your account exists. Contact messages are kept until you
          delete them with the account or the luggage profile. Deleting your account removes your profiles and
          messages, and revokes your tags.
        </p>
      </section>

      <section>
        <h2>7. Cookies</h2>
        <p className="mt-2">
          BAG ID uses only the cookies required to keep you signed in. There are no advertising cookies and no
          third-party analytics.
        </p>
      </section>

      <section>
        <h2>8. Your rights</h2>
        <p className="mt-2">
          You have the right to access, correct, export or delete your data, to withdraw consent for public fields, and
          to object to processing based on legitimate interest. Write to{" "}
          <a href="mailto:privacy@bagid.sk">privacy@bagid.sk</a>. You can also complain to the Slovak data protection
          authority, Úrad na ochranu osobných údajov Slovenskej republiky.
        </p>
      </section>

      <section>
        <h2>9. Security</h2>
        <p className="mt-2">
          Access to customer records is restricted by database row-level security. Owners can only read and edit their
          own records. Public pages receive a filtered set of fields through a dedicated database function. Activation
          codes are stored only as hashes, and service-role credentials are used exclusively on the server.
        </p>
      </section>

      <section>
        <h2>10. Changes</h2>
        <p className="mt-2">
          If this policy changes materially, we will update this page and, where appropriate, notify account holders by
          email.
        </p>
      </section>
    </LegalPage>
  );
}
