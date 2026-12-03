import { pageMetadata } from "@/lib/site"
import { OptionsCalculator } from "@/components/tools/OptionsCalculator"

export const metadata = pageMetadata(
    "Options calculator",
    "Black-Scholes price, Greeks, and implied volatility for a call or put. Educational only, not financial advice.",
    "/tools/options-calculator"
)

export default function OptionsCalculatorPage() {
    return <OptionsCalculator />
}
