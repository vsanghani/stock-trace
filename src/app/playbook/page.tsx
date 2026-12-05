import { GuideIndex } from "@/components/playbook/guide-index"
import { getGuidesByCategory } from "@/lib/playbook"
import { pageMetadata, SITE_NAME, siteUrl } from "@/lib/site"

const DESCRIPTION =
    "Plain-English guides to stocks, options and risk. General education from Plutox, not financial advice."

export const metadata = pageMetadata("Playbook", DESCRIPTION, "/playbook")

export default function PlaybookPage() {
    const groups = getGuidesByCategory()
    const guides = groups.flatMap((group) => group.guides)
    const pageUrl = new URL("/playbook", siteUrl()).toString()
    const structuredData = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `Playbook | ${SITE_NAME}`,
        description: DESCRIPTION,
        url: pageUrl,
        isPartOf: {
            "@type": "WebSite",
            name: SITE_NAME,
            url: siteUrl().origin,
        },
        mainEntity: {
            "@type": "ItemList",
            itemListElement: guides.map((guide, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: guide.title,
                url: new URL(`/playbook/${guide.slug}`, siteUrl()).toString(),
            })),
        },
    }

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
                }}
            />
            <GuideIndex groups={groups} />
        </>
    )
}
