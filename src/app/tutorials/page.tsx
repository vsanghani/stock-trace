import { TutorialIndex } from "@/components/tutorials/tutorial-index"
import { getTutorialsByCategory } from "@/lib/tutorials"
import { pageMetadata, SITE_NAME, siteUrl } from "@/lib/site"

const DESCRIPTION =
    "Plain-English lessons on stocks, options, orders, and the risks that catch new investors. General education from Plutox, not financial advice."

export const metadata = pageMetadata("Investing tutorials", DESCRIPTION, "/tutorials")

export default function TutorialsPage() {
    const groups = getTutorialsByCategory()
    const tutorials = groups.flatMap((group) => group.tutorials)
    const pageUrl = new URL("/tutorials", siteUrl()).toString()
    const structuredData = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `Investing tutorials | ${SITE_NAME}`,
        description: DESCRIPTION,
        url: pageUrl,
        isPartOf: {
            "@type": "WebSite",
            name: SITE_NAME,
            url: siteUrl().origin,
        },
        mainEntity: {
            "@type": "ItemList",
            itemListElement: tutorials.map((tutorial, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: tutorial.title,
                url: new URL(`/tutorials/${tutorial.slug}`, siteUrl()).toString(),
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
            <TutorialIndex groups={groups} />
        </>
    )
}
