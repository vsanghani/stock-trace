import Link from "next/link"
import { LegalPage } from "@/components/legal/legal-page"
import { pageMetadata, SITE_NAME } from "@/lib/site"

export const metadata = pageMetadata(
    "Privacy policy",
    `How ${SITE_NAME} collects, uses and stores information.`,
    "/privacy",
)

export default function PrivacyPage() {
    return (
        <LegalPage
            title="Privacy policy"
            lastUpdated="7 December 2026"
            description={`This policy describes how ${SITE_NAME} handles information when you use the site and the research app.`}
        >
            <h2>Who we are</h2>
            <p>
                {SITE_NAME} is a separate company. If we refer to “we” or
                “us” in this policy, we mean {SITE_NAME}. The product is available
                at this website and related pages we publish.
            </p>

            <h2>Information we collect</h2>
            <h3>Account information</h3>
            <p>
                If you create an account, our authentication provider (Clerk)
                processes the details you submit — typically an email address, or
                the profile information you allow through a social sign-in. We use
                that account to keep you signed in and to protect research routes
                and market-data APIs.
            </p>

            <h3>Usage that stays on your device</h3>
            <p>
                P&amp;L trades, correlation inputs, stress-test scenarios and whisper
                alerts that you type in are stored in your browser (local storage).
                That book is not uploaded to our servers as part of normal use.
                Following is different: it does not keep brokerage holdings in the
                browser.
            </p>

            <h3>Following</h3>
            <p>
                Following is an invited preview. Sign-in and read-only brokerage
                access use SnapTrade, a service of Passiv Inc. Passiv Inc. is the
                company named in SnapTrade&apos;s End User Terms. For people who
                are not permanent residents of the United States, those terms are
                governed by the laws of the Province of New Brunswick and the laws
                of Canada. SnapTrade&apos;s privacy policy says personal information
                may also be stored or processed in other countries, including the
                United States. Following does not use Clerk.
            </p>
            <p>
                Broker-sourced position quantities, and the Plutox prices used to
                turn them into percentage weights, are stored in Neon Postgres on
                AWS ap-southeast-2 (Sydney). The application is hosted on Vercel.
                Vercel may process information outside Australia, including in the
                United States. Dollar balances and brokerage login details are not stored for
                display. Holdings are shown to other invited testers only after
                you agree, and only once a snapshot is at least 24 hours old.
            </p>

            <h3>Requests you make in the app</h3>
            <p>
                When you search a ticker or open a report, we process the symbol
                you asked for so we can return quotes, fundamentals, options,
                valuation inputs or sentiment. Signed-out visitors can use ticker
                autocomplete; that endpoint returns symbol names only.
            </p>

            <h2>Cookies and similar technology</h2>
            <p>
                We use cookies and similar storage that Clerk needs to create and
                maintain a session for the research app, plus your theme preference
                in the browser. Following uses an httpOnly session cookie named
                plutox_following to keep an invited tester signed in. We do not run
                a separate advertising cookie program on {SITE_NAME}.
            </p>

            <h2>How we use information</h2>
            <ul>
                <li>To provide and secure the site, accounts and research tools</li>
                <li>To fetch the market data you requested</li>
                <li>To remember display preferences such as light or dark theme</li>
                <li>To diagnose outages and abuse of the service</li>
            </ul>
            <p>We do not sell your personal information.</p>

            <h2>Processors and data sources</h2>
            <p>
                We rely on third parties to run the product. Depending on what you
                use, that can include:
            </p>
            <ul>
                <li>Clerk, for authentication and session management of the research app. Following does not use Clerk.</li>
                <li>SnapTrade (Passiv Inc., Canada), for Following sign-in and read-only brokerage access</li>
                <li>Neon Postgres on AWS ap-southeast-2 (Sydney), for Following records</li>
                <li>Yahoo Finance, for quotes, search and company data</li>
                <li>
                    Optional providers for sentiment and fundamentals (for example
                    OpenRouter, Alpha Vantage and Financial Modeling Prep) when those
                    integrations are enabled
                </li>
                <li>Vercel, to host the application, which may process information outside Australia, including in the United States.</li>
            </ul>
            <p>
                Those parties process data under their own terms. Market data they
                supply may be delayed or incomplete.
            </p>

            <h2>How long we keep it</h2>
            <p>
                Account records last for as long as your account remains open.
                Browser-stored tools last until you clear site data or remove them
                in the product. Following brokerage records are kept for the preview
                unless the tester deletes them or access ends, subject to records
                Plutox must keep by law. Server logs are kept only as long as needed
                to operate and secure the service.
            </p>

            <h2>Your choices</h2>
            <p>
                You can close your account through the account menu, clear local
                tool data in your browser, and request access or deletion of
                account information. Invited Following testers can disconnect a
                brokerage or delete brokerage data on the Following data page.
                They can also ask at support@plutox.site.
                Disconnecting a brokerage stops Following from reading the account.
                Already published holdings stay visible until the tester deletes
                the brokerage data or Plutox actions a request. Where a
                data-protection law gives you further rights, we will honour a
                valid request.
            </p>

            <h2>Children</h2>
            <p>
                {SITE_NAME} is not directed at children under 16, and we do not
                knowingly collect personal information from them. Invited testers
                for Following must be 18 or older.
            </p>

            <h2>Changes</h2>
            <p>
                We may update this policy as the product changes. The “Last
                updated” date at the top will change when we do. Continued use
                after an update means you accept the revised policy.
            </p>

            <h2>Contact</h2>
            <p>
                Privacy questions about this policy are handled by {SITE_NAME}. Write
                to <a href="mailto:support@plutox.site">support@plutox.site</a>. See
                also our <Link href="/terms">terms of use</Link>.
            </p>
        </LegalPage>
    )
}
