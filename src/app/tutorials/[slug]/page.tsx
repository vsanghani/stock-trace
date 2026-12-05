import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { MDXRemote } from "next-mdx-remote/rsc"
import { TutorialArticle } from "@/components/tutorials/tutorial-article"
import { tutorialMdxComponents } from "@/components/tutorials/tutorial-mdx"
import {
    getAllTutorials,
    getRelatedTutorials,
    getTutorialBySlug,
    TutorialNotFoundError,
} from "@/lib/tutorials"
import { SITE_NAME } from "@/lib/site"

type Props = {
    params: Promise<{
        slug: string
    }>
}

export const dynamicParams = false

export async function generateStaticParams() {
    return getAllTutorials().map((tutorial) => ({
        slug: tutorial.slug,
    }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params
    try {
        const tutorial = getTutorialBySlug(slug)
        const modifiedTime = `${tutorial.updated}T12:00:00.000Z`
        return {
            title: tutorial.title,
            description: tutorial.summary,
            keywords: tutorial.keywords,
            alternates: {
                canonical: `/tutorials/${tutorial.slug}`,
            },
            openGraph: {
                type: "article",
                title: tutorial.title,
                description: tutorial.summary,
                url: `/tutorials/${tutorial.slug}`,
                publishedTime: modifiedTime,
                modifiedTime,
                tags: tutorial.keywords,
                images: [
                    {
                        url: "/og.png",
                        width: 1200,
                        height: 630,
                        alt: `${tutorial.title} — educational article from ${SITE_NAME}`,
                    },
                ],
            },
        }
    } catch (error) {
        if (error instanceof TutorialNotFoundError) {
            return {
                title: "Tutorial not found",
                description: `Educational articles from ${SITE_NAME}.`,
            }
        }
        throw error
    }
}

export default async function TutorialPage({ params }: Props) {
    const { slug } = await params
    let tutorial
    try {
        tutorial = getTutorialBySlug(slug)
    } catch (error) {
        if (error instanceof TutorialNotFoundError) notFound()
        throw error
    }

    const related = getRelatedTutorials(tutorial)

    return (
        <TutorialArticle tutorial={tutorial} related={related}>
            <MDXRemote source={tutorial.body} components={tutorialMdxComponents} />
        </TutorialArticle>
    )
}
