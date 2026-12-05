import type { MetadataRoute } from "next"
import { getAllPosts } from "@/lib/blog"
import { BLOG_TOPICS } from "@/lib/blog-topics"
import { getAllGuides } from "@/lib/playbook"
import { siteUrl } from "@/lib/site"

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = siteUrl().origin
    const staticPages: MetadataRoute.Sitemap = [
        { url: baseUrl, priority: 1 },
        { url: `${baseUrl}/blog`, changeFrequency: "weekly", priority: 0.9 },
        { url: `${baseUrl}/playbook`, changeFrequency: "weekly", priority: 0.9 },
        { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.5 },
        { url: `${baseUrl}/tools/options-calculator`, changeFrequency: "monthly", priority: 0.6 },
        { url: `${baseUrl}/company`, changeFrequency: "monthly", priority: 0.5 },
        { url: `${baseUrl}/privacy`, changeFrequency: "yearly", priority: 0.3 },
        { url: `${baseUrl}/terms`, changeFrequency: "yearly", priority: 0.3 },
    ]

    const articles: MetadataRoute.Sitemap = getAllPosts().map((post) => ({
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: new Date(
            post.frontmatter.reviewed ?? post.frontmatter.updated ?? post.frontmatter.date
        ),
        changeFrequency: "monthly",
        priority: 0.8,
    }))

    const guides: MetadataRoute.Sitemap = getAllGuides().map((guide) => ({
        url: `${baseUrl}/playbook/${guide.slug}`,
        lastModified: new Date(`${guide.updated}T12:00:00`),
        changeFrequency: "monthly",
        priority: 0.8,
    }))

    const topics: MetadataRoute.Sitemap = BLOG_TOPICS.map((topic) => ({
        url: `${baseUrl}/blog/topics/${topic.slug}`,
        changeFrequency: "weekly",
        priority: 0.85,
    }))

    return [...staticPages, ...topics, ...articles, ...guides]
}
