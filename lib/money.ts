export type Currency = "LYD" | "USD";
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const toLyd = (usd: number, rate: number) => round2(usd * rate);
const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
export const lyd = (n: number) => `${nf.format(round2(n))} د.ل`;
export const usd = (n: number) => `${nf.format(round2(n))} $`;
export const num = (n: number) => nf.format(n);
