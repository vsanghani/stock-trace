import Link from "next/link"
import { LegalPage } from "@/components/legal/legal-page"
import { pageMetadata, SITE_NAME } from "@/lib/site"

export const metadata = pageMetadata(
    "Company",
    `${SITE_NAME} is a company that provides a stock research workspace.`,
    "/company",
)

export default function CompanyPage() {
    return (
        <LegalPage
            title="Company"
            description={`${SITE_NAME} is a separate company. It provides a research workspace for listed stocks.`}
        >
            <h2>{SITE_NAME}</h2>
            <p>
                {SITE_NAME} is its own business. The company provides a research
                workspace for people who need a clear view of markets and their own
                positions: search a listing, read the fundamentals and sentiment,
                then pressure-test a portfolio with valuation, correlation and
                scenario tools.
            </p>

            <h2>The product</h2>
            <p>
                {SITE_NAME} covers major exchanges including NYSE, NASDAQ, ASX, HKEX,
                JPX and LSE, with search across further global listings. The public
                site explains the product; the research app sits behind a free
                account.
            </p>
            <p>
                Read the full story on our <Link href="/about">about</Link> page, or
                browse the <Link href="/blog">blog</Link> for notes and analysis.
            </p>

            <h2>Contact</h2>
            <p>
                For product questions, press or partnership enquiries, use the pages
                on this website. The <Link href="/about">about</Link> page describes
                the product, the <Link href="/privacy">privacy policy</Link> describes
                how information is handled, and the <Link href="/terms">terms</Link>{" "}
                describe the rules of use.
            </p>
        </LegalPage>
    )
}
