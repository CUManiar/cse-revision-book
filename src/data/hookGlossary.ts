export type HookEntry = {
  key: string;
  title: string;
  explain: string;
};

/**
 * Shared glossary of UPSC mnemonics / hooks so repeated hooks anywhere in
 * Polity or History expand cleanly on hover or keyboard focus.
 */
export const HOOK_GLOSSARY: HookEntry[] = [
  {
    key: "KUMBTA",
    title: "KUMBTA — 6 Bicameral States",
    explain:
      "States with a Legislative Council (Vidhan Parishad, Art 168–171): Karnataka, Uttar Pradesh, Maharashtra, Bihar, Telangana, Andhra Pradesh.",
  },
  {
    key: "AMTM",
    title: "AMTM — 6th Schedule States",
    explain:
      "Tribal Autonomous District Councils under Art 244(2) & 6th Schedule: Assam, Meghalaya, Tripura, Mizoram.",
  },
  {
    key: "SSS · DR · JLEF",
    title: "SSS · DR · JLEF — Preamble",
    explain:
      "Sovereign, Socialist, Secular · Democratic, Republic · Justice, Liberty, Equality, Fraternity (42nd Amdt 1976 added Socialist, Secular, Integrity).",
  },
  {
    key: "TEARS OF OLD PM",
    title: "TEARS OF OLD PM — 12 Schedules",
    explain:
      "Territories, Emoluments, Affirmations, Rajya Sabha, Scheduled Areas, Other Tribal (AMTM), Federal Lists, Official Languages, Land Reforms (9th), Defection (10th), Panchayats (11th), Municipalities (12th).",
  },
  {
    key: "B-C-D + C-S-S + A",
    title: "B-C-D + C-S-S + A — Constitution Traits",
    explain:
      "Brevity, Clarity, Definiteness · Codified, Supreme, Sovereign · Authority of the Constitution.",
  },
  {
    key: "389 → 299",
    title: "389 → 299 — Constituent Assembly",
    explain:
      "Original strength 389 (296 British India + 93 Princely States) → 299 post-Partition (229 Provinces + 70 States); 284 signed on 26 Nov 1949.",
  },
  {
    key: "552 → 549",
    title: "552 → 549 — Princely Integration",
    explain:
      "552 princely states inside India → 549 joined immediately; 3 held out: Hyderabad (Op. Polo), Junagadh (Plebiscite), Kashmir (Instrument of Accession).",
  },
  {
    key: "14 + 6",
    title: "14 + 6 — States Reorganisation (1956)",
    explain:
      "7th Constitutional Amendment & States Reorganisation Act 1956 created 14 States and 6 Union Territories.",
  },
  {
    key: "S-K-T-S-L",
    title: "S-K-T-S-L — Delhi Sultanate",
    explain:
      "Five dynasties (1206–1526 CE): Slave (Mamluk) → Khilji → Tughlaq → Sayyid → Lodi.",
  },
  {
    key: "L-B-S-K",
    title: "L-B-S-K — Buddha's 4 Sites",
    explain:
      "Lumbini (Birth, 563 BCE) → Bodh Gaya (Enlightenment, 35) → Sarnath (1st Sermon) → Kushinagar (Mahaparinirvana, 80).",
  },
  {
    key: "R-V-P-K",
    title: "R-V-P-K — 4 Buddhist Councils",
    explain:
      "Rajagriha (483 BCE, Ajatashatru/Mahakassapa) → Vaishali (383 BCE, Kalashoka/Sabakami) → Pataliputra (250 BCE, Ashoka/Moggaliputta Tissa) → Kashmir (1st c. CE, Kanishka/Vasumitra).",
  },
];
