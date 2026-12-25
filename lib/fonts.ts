import { Amiri, Aref_Ruqaa, Cairo, IBM_Plex_Sans_Arabic, Reem_Kufi, Tajawal } from "next/font/google";

const ruqaa = Aref_Ruqaa({ subsets: ["arabic", "latin"], weight: ["400", "700"], display: "swap", variable: "--f-ruqaa" });
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--f-plex" });
const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"], display: "swap", variable: "--f-amiri", preload: false });
const reem = Reem_Kufi({ subsets: ["arabic", "latin"], display: "swap", variable: "--f-reem", preload: false });
const cairo = Cairo({ subsets: ["arabic", "latin"], display: "swap", variable: "--f-cairo", preload: false });
const tajawal = Tajawal({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], display: "swap", variable: "--f-tajawal", preload: false });

export const fontClasses = [ruqaa, plex, amiri, reem, cairo, tajawal].map((f) => f.variable).join(" ");
