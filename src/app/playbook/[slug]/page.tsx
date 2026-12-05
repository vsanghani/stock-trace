import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { MDXRemote } from "next-mdx-remote/rsc"
import { GuideArticle } from "@/components/playbook/guide-article"
import { guideMdxComponents } from "@/components/playbook/guide-mdx"
import {
    getAllGuides,
    getRelatedGuides,
    getGuideBySlug,
    GuideNotFoundError,
} from "@/lib/playbook"
import { SITE_NAME } from "@/lib/site"

type Props = {
    params: Promise<{
        slug: string
    }>
}

export const dynamicParams = false

export async function generateStaticParams() {
    return getAllGuides().map((guide) => ({
        slug: guide.slug,
    }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params
    try {
        const guide = getGuideBySlug(slug)
        const modifiedTime = `${guide.updated}T12:00:00.000Z`
        return {
            title: guide.title,
            description: guide.summary,
            keywords: guide.keywords,
            alternates: {
                canonical: `/playbook/${guide.slug}`,
            },
            openGraph: {
                type: "article",
                title: guide.title,
                description: guide.summary,
                url: `/playbook/${guide.slug}`,
                publishedTime: modifiedTime,
                modifiedTime,
                tags: guide.keywords,
                images: [
                    {
                        url: "/og.png",
                        width: 1200,
                        height: 630,
                        alt: `${guide.title} — a guide from ${SITE_NAME}`,
                    },
                ],
            },
        }
    } catch (error) {
        if (error instanceof GuideNotFoundError) {
            return {
                title: "Guide not found",
                description: `Guides from ${SITE_NAME}.`,
            }
        }
        throw error
    }
}

export default async function GuidePage({ params }: Props) {
    const { slug } = await params
    let guide
    try {
        guide = getGuideBySlug(slug)
    } catch (error) {
        if (error instanceof GuideNotFoundError) notFound()
        throw error
    }

    const related = getRelatedGuides(guide)

    return (
        <GuideArticle guide={guide} related={related}>
            <MDXRemote source={guide.body} components={guideMdxComponents} />
        </GuideArticle>
    )
}
