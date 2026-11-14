import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms that apply to BAG ID accounts, NFC tags and public luggage profiles.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      updated="14 November 2026"
      intro="These terms cover the BAG ID NFC luggage identification service. By creating an account or activating a tag, you agree to them."
    >
      <section>
        <h2>1. Who we are</h2>
        <p className="mt-2">
          BAG ID is an NFC luggage identification product operated by a student company based in the Slovak Republic.
          You can reach us at <a href="mailto:hello@bagid.sk">hello@bagid.sk</a>.
        </p>
      </section>

      <section>
        <h2>2. What BAG ID is</h2>
        <p className="mt-2">
          A BAG ID tag contains a link to a webpage. Tapping the tag opens a public luggage profile managed by its
          owner. The finder can use a contact form to message the owner.
        </p>
        <p className="mt-2">
          BAG ID is not a GPS tracker and does not provide location tracking, live tracking, alerts based on movement,
          or any guarantee that lost luggage will be recovered.
        </p>
      </section>

      <section>
        <h2>3. Accounts</h2>
        <ul>
          <li>You must provide accurate account details and keep your password secure.</li>
          <li>You are responsible for activity carried out with your account and your tags.</li>
          <li>One person should own each tag. Do not activate a tag you did not purchase or receive from BAG ID.</li>
          <li>Activation codes are single-use and expire. A successfully activated tag cannot be claimed again.</li>
        </ul>
      </section>

      <section>
        <h2>4. Your content and acceptable use</h2>
        <p className="mt-2">
          You keep ownership of the information you publish. You grant BAG ID the technical permission needed to store
          and display it on your public profile.
        </p>
        <ul>
          <li>Do not publish another person&apos;s private information without their permission.</li>
          <li>Do not use the contact form for spam, harassment, fraud or unlawful content.</li>
          <li>Do not attempt to access other customers&apos; records, scrape tags or bypass activation.</li>
          <li>Do not use BAG ID for emergency or safety-critical purposes.</li>
        </ul>
        <p className="mt-2">
          We may suspend or revoke a tag or account that breaks these rules, or that we reasonably believe is being
          used to harm someone.
        </p>
      </section>

      <section>
        <h2>5. Availability and changes</h2>
        <p className="mt-2">
          The service is provided on a best-effort basis. Features may change as the product develops. We aim to give
          reasonable notice of significant changes, but we do not guarantee uninterrupted availability.
        </p>
      </section>

      <section>
        <h2>6. Liability</h2>
        <p className="mt-2">
          BAG ID provides an identification tool. We are not responsible for the loss of luggage, for the behaviour of
          finders, or for the accuracy of information a customer publishes. To the extent permitted by law, our
          liability is limited to the amount you paid for the tag.
        </p>
      </section>

      <section>
        <h2>7. Ending your use</h2>
        <p className="mt-2">
          You can delete your account in the dashboard at any time. Deleting your account removes your luggage profiles
          and messages and revokes your tags. We may retain limited technical records where the law requires it.
        </p>
      </section>

      <section>
        <h2>8. Governing law</h2>
        <p className="mt-2">
          These terms are governed by the laws of the Slovak Republic. Consumer rights under applicable EU and Slovak
          law are not affected.
        </p>
      </section>
    </LegalPage>
  );
}
