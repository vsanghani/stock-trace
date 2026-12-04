/** Plain-English help for the options calculator. Shown in the tap popovers. */
export const HELP_COPY = {
    price:
        "The theoretical price is what this model says the option is worth, in the same units as the stock price you typed. It is not a live market quote. A price of 10.45 means the model values one option at 10.45.",
    delta:
        "Delta is how much the option price changes when the stock moves by 1, with every other input held still. A delta of 0.60 means the option moves about 0.60 for a 1 rise in the stock, and about 0.60 the other way for a 1 fall. Calls run from 0 to 1 and puts from -1 to 0. The number is option price per 1 of stock price.",
    gamma:
        "Gamma is how much delta itself changes when the stock moves by 1. A gamma of 0.05 means delta rises by about 0.05 if the stock rises by 1. It is largest when the stock is near the strike. The number is change in delta per 1 of stock price.",
    thetaDay:
        "Theta per day is time decay: how much the option price changes after one calendar day if the stock price and volatility stay the same. A theta of -0.05 means the option loses about 0.05 of value that day. The number is option price per calendar day.",
    thetaYear:
        "Theta per year is the same time decay added up over a 365-day year, not a different risk. A theta per year of -18.25 is the same idea as about -0.05 per day. The number is option price per year.",
    vega:
        "Vega is how much the option price changes when volatility rises by 1 percentage point, for example from 20% to 21%. A vega of 0.40 means the price rises about 0.40 for that one-point rise. The number is option price per 1 percentage point of volatility.",
    rho:
        "Rho is how much the option price changes when the risk-free rate rises by 1 percentage point, for example from 5% to 6%. A rho of 0.50 means the price rises about 0.50 for that one-point rise. The number is option price per 1 percentage point of the rate.",
    impliedVolatility:
        "Implied volatility is the volatility that makes the model price match the market price you typed. A result of 22.50% means that quote lines up with 22.50% annual volatility in this model. The number is a percent. If the quote is too low or too high for any volatility, the calculator says there is no solution.",
    riskFreeRate:
        "The risk-free rate is the interest you could earn with no default risk, typed as a percent per year. Enter 5 for 5%, not 0.05. The model compounds it continuously. A higher rate makes calls worth more and puts worth less.",
    dividendYield:
        "Dividend yield is the income the stock pays, as a continuous percent per year. Enter 2 for a 2% yield, or 0 if it pays nothing. A higher yield makes calls worth less and puts worth more, because the share price is expected to drop by the dividend.",
    volatility:
        "Volatility is how widely the stock price is expected to swing, as a percent per year. Enter 20 for 20% annual volatility, not 0.20. Higher volatility makes both calls and puts more expensive, because large moves become more likely.",
    marketPrice:
        "Market price is an optional quote for this option, in the same units as the stock price. It is used only to solve implied volatility. Leave it blank if you only want the theoretical price and the Greeks.",
} as const

export type HelpId = keyof typeof HELP_COPY
