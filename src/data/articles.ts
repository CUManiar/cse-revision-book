export type ArticleCategory =
  | "Rights & Citizenship"
  | "DPSP, Duties & Executive"
  | "Parliament & Union Judiciary"
  | "States, Federalism & Local"
  | "Bodies, Services & Emergency";

export type ArticleCard = {
  article: string;
  provision: string;
  category: ArticleCategory;
  hook: string;
};

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
  "Rights & Citizenship",
  "DPSP, Duties & Executive",
  "Parliament & Union Judiciary",
  "States, Federalism & Local",
  "Bodies, Services & Emergency",
];

export const ARTICLES_DATA: ArticleCard[] = [
  // Rights & Citizenship
  {
    article: "Article 1",
    provision: "India, that is Bharat, shall be a Union of States",
    category: "Rights & Citizenship",
    hook: "Part I · Union, not Federation",
  },
  {
    article: "Article 3",
    provision:
      "Formation of new States and alteration of areas, boundaries or names",
    category: "Rights & Citizenship",
    hook: "Simple majority; not an Art 368 amendment",
  },
  {
    article: "Article 9",
    provision:
      "Voluntary acquisition of foreign citizenship terminates Indian citizenship",
    category: "Rights & Citizenship",
    hook: "Part II · Single citizenship",
  },
  {
    article: "Article 11",
    provision: "Parliament's power to regulate the right of citizenship by law",
    category: "Rights & Citizenship",
    hook: "Basis of Citizenship Act, 1955",
  },
  {
    article: "Article 12",
    provision: "Definition of 'State' for Part III (Fundamental Rights)",
    category: "Rights & Citizenship",
    hook: "Union, States, Local bodies & authorities",
  },
  {
    article: "Article 13",
    provision:
      "Laws inconsistent with or in derogation of Fundamental Rights are void",
    category: "Rights & Citizenship",
    hook: "Anchor of Judicial Review",
  },
  {
    article: "Article 14",
    provision: "Equality before law and equal protection of the laws",
    category: "Rights & Citizenship",
    hook: "British + US concepts",
  },
  {
    article: "Article 15",
    provision:
      "Prohibition of discrimination on grounds of religion, race, caste, sex or place of birth",
    category: "Rights & Citizenship",
    hook: "15(6): EWS 10% (103rd Amdt)",
  },
  {
    article: "Article 16",
    provision: "Equality of opportunity in matters of public employment",
    category: "Rights & Citizenship",
    hook: "Citizens only; 16(4) backward classes",
  },
  {
    article: "Article 17",
    provision: "Abolition of Untouchability and its practice in any form",
    category: "Rights & Citizenship",
    hook: "Absolute right (no exceptions)",
  },
  {
    article: "Article 18",
    provision:
      "Abolition of titles (except military and academic distinctions)",
    category: "Rights & Citizenship",
    hook: "Balaji Raghavan 1996: Padma awards valid",
  },
  {
    article: "Article 19",
    provision:
      "Protection of six freedoms (speech, assembly, association, movement, residence, profession)",
    category: "Rights & Citizenship",
    hook: "Suspended automatically under Art 358 (war/ext. aggression)",
  },
  {
    article: "Article 20",
    provision:
      "Protection in respect of conviction for offences (ex-post-facto, double jeopardy, self-incrimination)",
    category: "Rights & Citizenship",
    hook: "Cannot be suspended even in Emergency (44th Amdt)",
  },
  {
    article: "Article 21",
    provision:
      "Protection of life and personal liberty (procedure established by law)",
    category: "Rights & Citizenship",
    hook: "Maneka Gandhi 1978 added due process",
  },
  {
    article: "Article 21A",
    provision: "Right to free and compulsory elementary education (6–14 years)",
    category: "Rights & Citizenship",
    hook: "86th Amendment Act, 2002",
  },
  {
    article: "Article 22",
    provision: "Protection against arrest and detention in certain cases",
    category: "Rights & Citizenship",
    hook: "24-hour magistrate rule + preventive detention",
  },
  {
    article: "Article 23",
    provision:
      "Prohibition of traffic in human beings and forced labour (begar)",
    category: "Rights & Citizenship",
    hook: "Right against Exploitation",
  },
  {
    article: "Article 24",
    provision:
      "Prohibition of employment of children below 14 years in factories/mines",
    category: "Rights & Citizenship",
    hook: "Absolute ban on hazardous child labour",
  },
  {
    article: "Article 25",
    provision:
      "Freedom of conscience and free profession, practice and propagation of religion",
    category: "Rights & Citizenship",
    hook: "Subject to public order, morality, health",
  },
  {
    article: "Article 29",
    provision:
      "Protection of language, script and culture of minorities (any section of citizens)",
    category: "Rights & Citizenship",
    hook: "Citizens only",
  },
  {
    article: "Article 30",
    provision:
      "Right of religious and linguistic minorities to establish and administer educational institutions",
    category: "Rights & Citizenship",
    hook: "Citizens only",
  },
  {
    article: "Article 32",
    provision:
      "Right to Constitutional Remedies (move Supreme Court via 5 writs)",
    category: "Rights & Citizenship",
    hook: "Ambedkar: 'Heart and soul of the Constitution'",
  },

  // DPSP, Duties & Executive
  {
    article: "Article 39A",
    provision: "Equal justice and free legal aid",
    category: "DPSP, Duties & Executive",
    hook: "42nd Amdt 1976 · basis of NALSA",
  },
  {
    article: "Article 40",
    provision: "Organisation of village panchayats as units of self-government",
    category: "DPSP, Duties & Executive",
    hook: "Gandhian DPSP → 73rd Amdt",
  },
  {
    article: "Article 43B",
    provision: "Promotion of co-operative societies",
    category: "DPSP, Duties & Executive",
    hook: "97th Amendment Act, 2011",
  },
  {
    article: "Article 44",
    provision: "Uniform Civil Code for the citizens throughout India",
    category: "DPSP, Duties & Executive",
    hook: "Liberal-intellectual DPSP",
  },
  {
    article: "Article 45",
    provision: "Early childhood care and education for children below 6 years",
    category: "DPSP, Duties & Executive",
    hook: "Modified by 86th Amdt 2002",
  },
  {
    article: "Article 48A",
    provision:
      "Protection and improvement of environment, forests and wildlife",
    category: "DPSP, Duties & Executive",
    hook: "42nd Amendment Act, 1976",
  },
  {
    article: "Article 50",
    provision: "Separation of judiciary from executive in public services",
    category: "DPSP, Duties & Executive",
    hook: "50-50 separation",
  },
  {
    article: "Article 51",
    provision: "Promotion of international peace and security",
    category: "DPSP, Duties & Executive",
    hook: "Last article of Part IV",
  },
  {
    article: "Article 51A",
    provision: "Eleven Fundamental Duties of citizens",
    category: "DPSP, Duties & Executive",
    hook: "Part IVA · 42nd Amdt (10) + 86th Amdt (11th)",
  },
  {
    article: "Article 54",
    provision: "Electoral College for the election of the President",
    category: "DPSP, Duties & Executive",
    hook: "Elected MPs + Elected MLAs (incl. Delhi/Puducherry)",
  },
  {
    article: "Article 60",
    provision: "Oath or affirmation by the President (before CJI)",
    category: "DPSP, Duties & Executive",
    hook: "Own article, NOT 3rd Schedule",
  },
  {
    article: "Article 61",
    provision: "Procedure for impeachment of the President",
    category: "DPSP, Duties & Executive",
    hook: "2/3rd of TOTAL membership of each House",
  },
  {
    article: "Article 72",
    provision: "Pardoning power of the President (incl. death & court-martial)",
    category: "DPSP, Duties & Executive",
    hook: "Compare with Governor's Art 161",
  },
  {
    article: "Article 74",
    provision:
      "Council of Ministers headed by PM to aid and advise the President",
    category: "DPSP, Duties & Executive",
    hook: "42nd made binding; 44th allowed 1 reconsideration",
  },
  {
    article: "Article 75",
    provision:
      "Appointment of PM & Ministers; collective responsibility to Lok Sabha",
    category: "DPSP, Duties & Executive",
    hook: "91st Amdt: CoM capped at 15% of LS",
  },
  {
    article: "Article 76",
    provision: "Attorney General for India (highest Law Officer)",
    category: "DPSP, Duties & Executive",
    hook: "SGI/ASGs not mentioned here",
  },
  {
    article: "Article 78",
    provision:
      "Duties of Prime Minister to furnish information to the President",
    category: "DPSP, Duties & Executive",
    hook: "State counterpart: Art 167",
  },

  // Parliament & Union Judiciary
  {
    article: "Article 79",
    provision:
      "Constitution of Parliament (President + Rajya Sabha + Lok Sabha)",
    category: "Parliament & Union Judiciary",
    hook: "Three organs of Parliament",
  },
  {
    article: "Article 85",
    provision: "Sessions of Parliament, prorogation and dissolution",
    category: "Parliament & Union Judiciary",
    hook: "Max gap between sessions ≤ 6 months",
  },
  {
    article: "Article 100",
    provision: "Voting in Houses and Quorum (1/10th of total membership)",
    category: "Parliament & Union Judiciary",
    hook: "55 in LS, 25 in RS",
  },
  {
    article: "Article 102",
    provision:
      "Disqualifications for membership of Parliament (office of profit & 10th Schedule)",
    category: "Parliament & Union Judiciary",
    hook: "President + ECI vs Presiding Officer",
  },
  {
    article: "Article 105",
    provision: "Powers, privileges and immunities of Parliament and MPs",
    category: "Parliament & Union Judiciary",
    hook: "Freedom of speech inside House",
  },
  {
    article: "Article 108",
    provision: "Joint sitting of both Houses in certain cases",
    category: "Parliament & Union Judiciary",
    hook: "LS Speaker presides; no Money/Const. Amdt bills",
  },
  {
    article: "Article 109",
    provision: "Special procedure in respect of Money Bills (14-day RS limit)",
    category: "Parliament & Union Judiciary",
    hook: "Tested in PYQ 2024",
  },
  {
    article: "Article 110",
    provision: "Definition of Money Bills (Speaker's certification is final)",
    category: "Parliament & Union Judiciary",
    hook: "LS only + President's prior recommendation",
  },
  {
    article: "Article 111",
    provision: "Assent to Bills (absolute, suspensive, pocket veto)",
    category: "Parliament & Union Judiciary",
    hook: "No pocket veto for Const. Amdt (24th Amdt)",
  },
  {
    article: "Article 112",
    provision: "Annual Financial Statement (Union Budget)",
    category: "Parliament & Union Judiciary",
    hook: "Word 'Budget' is NOT in Constitution",
  },
  {
    article: "Article 117",
    provision: "Special provisions as to Financial Bills (Type I and Type II)",
    category: "Parliament & Union Judiciary",
    hook: "117(1) = Fin Bill I; 117(3) = Fin Bill II",
  },
  {
    article: "Article 123",
    provision: "Power of President to promulgate Ordinances during recess",
    category: "Parliament & Union Judiciary",
    hook: "Max life 6 months + 6 weeks; State: Art 213",
  },
  {
    article: "Article 124",
    provision: "Establishment and constitution of Supreme Court",
    category: "Parliament & Union Judiciary",
    hook: "Collegium & removal Art 124(4)",
  },
  {
    article: "Article 129",
    provision:
      "Supreme Court to be a Court of Record (power to punish for contempt)",
    category: "Parliament & Union Judiciary",
    hook: "HC counterpart: Art 215",
  },
  {
    article: "Article 131",
    provision: "Original jurisdiction of the Supreme Court (federal disputes)",
    category: "Parliament & Union Judiciary",
    hook: "Excludes Art 262 water disputes",
  },
  {
    article: "Article 136",
    provision: "Special Leave to appeal by the Supreme Court (SLP)",
    category: "Parliament & Union Judiciary",
    hook: "Discretionary; excludes military tribunals",
  },
  {
    article: "Article 142",
    provision: "Supreme Court decrees/orders for doing 'complete justice'",
    category: "Parliament & Union Judiciary",
    hook: "Unique extraordinary power of SC",
  },
  {
    article: "Article 143",
    provision:
      "Power of President to consult Supreme Court (Advisory jurisdiction)",
    category: "Parliament & Union Judiciary",
    hook: "Opinion not binding on President",
  },
  {
    article: "Article 148",
    provision: "Comptroller and Auditor-General of India (CAG)",
    category: "Parliament & Union Judiciary",
    hook: "6 yrs / 65 yrs; removed like SC judge",
  },

  // States, Federalism & Local
  {
    article: "Article 153",
    provision: "Governors of States (7th Amdt: same person for 2+ states)",
    category: "States, Federalism & Local",
    hook: "Union Executive ends at 151; States start 152",
  },
  {
    article: "Article 161",
    provision:
      "Power of Governor to grant pardons, reprieves, respites or remissions",
    category: "States, Federalism & Local",
    hook: "Cannot pardon death sentence or court-martial",
  },
  {
    article: "Article 163",
    provision:
      "Council of Ministers to aid and advise Governor (explicit discretion)",
    category: "States, Federalism & Local",
    hook: "Unlike President's Art 74",
  },
  {
    article: "Article 165",
    provision: "Advocate-General for the State",
    category: "States, Federalism & Local",
    hook: "Qualified as HC judge; right to speak (Art 177)",
  },
  {
    article: "Article 169",
    provision: "Abolition or creation of Legislative Councils in States",
    category: "States, Federalism & Local",
    hook: "Assembly special maj → Parliament simple maj",
  },
  {
    article: "Article 200",
    provision: "Governor's assent to Bills (or reserving for President)",
    category: "States, Federalism & Local",
    hook: "Followed by Art 201 (President's assent)",
  },
  {
    article: "Article 213",
    provision: "Power of Governor to promulgate Ordinances during recess",
    category: "States, Federalism & Local",
    hook: "Mirror of Art 123 (213 ↔ 123)",
  },
  {
    article: "Article 226",
    provision: "Power of High Courts to issue writs (FRs + any other purpose)",
    category: "States, Federalism & Local",
    hook: "Wider than SC Art 32",
  },
  {
    article: "Article 233",
    provision:
      "Appointment of District Judges by Governor in consultation with High Court",
    category: "States, Federalism & Local",
    hook: "Subordinate Courts (Part VI Ch VI)",
  },
  {
    article: "Article 239AA",
    provision: "Special provisions with respect to Delhi (NCT Assembly & CoM)",
    category: "States, Federalism & Local",
    hook: "69th Amdt 1991; excludes Police, Public Order, Land",
  },
  {
    article: "Article 243G",
    provision:
      "Powers, authority and responsibilities of Panchayats (11th Schedule)",
    category: "States, Federalism & Local",
    hook: "29 subjects; Municipalities: 243W (18 subjects)",
  },
  {
    article: "Article 243ZD",
    provision: "Committee for District Planning (DPC — 4/5th elected)",
    category: "States, Federalism & Local",
    hook: "MPC is Art 243ZE (2/3rd elected)",
  },
  {
    article: "Article 244",
    provision:
      "Administration of Scheduled Areas (5th Sch) and Tribal Areas (6th Sch)",
    category: "States, Federalism & Local",
    hook: "6th Sch = AMTM (Assam, Meghalaya, Tripura, Mizoram)",
  },
  {
    article: "Article 248",
    provision: "Residuary powers of legislation vested in Parliament",
    category: "States, Federalism & Local",
    hook: "Canadian model (Entry 97 Union List)",
  },
  {
    article: "Article 249",
    provision:
      "Power of Parliament to legislate on State List in national interest",
    category: "States, Federalism & Local",
    hook: "Requires Rajya Sabha 2/3rd present & voting",
  },
  {
    article: "Article 262",
    provision:
      "Adjudication of disputes relating to waters of inter-State rivers",
    category: "States, Federalism & Local",
    hook: "Parliament can bar SC/court jurisdiction",
  },
  {
    article: "Article 263",
    provision: "Provisions with respect to an Inter-State Council",
    category: "States, Federalism & Local",
    hook: "Est. 1990 on Sarkaria rec.; PM chairs",
  },
  {
    article: "Article 266",
    provision: "Consolidated Funds and Public Accounts of India and the States",
    category: "States, Federalism & Local",
    hook: "Parliamentary approval needed for CFI",
  },
  {
    article: "Article 267",
    provision: "Contingency Fund of India (placed at disposal of President)",
    category: "States, Federalism & Local",
    hook: "No prior Parliamentary approval needed",
  },
  {
    article: "Article 279A",
    provision: "Goods and Services Tax (GST) Council",
    category: "States, Federalism & Local",
    hook: "101st Amdt 2016; 1/3 Centre + 2/3 States; 3/4 decision",
  },
  {
    article: "Article 280",
    provision: "Finance Commission (constituted every 5 years by President)",
    category: "States, Federalism & Local",
    hook: "Chair + 4 members; advisory",
  },
  {
    article: "Article 300A",
    provision:
      "Persons not to be deprived of property save by authority of law",
    category: "States, Federalism & Local",
    hook: "44th Amdt 1978 moved Right to Property here",
  },

  // Bodies, Services & Emergency
  {
    article: "Article 311",
    provision:
      "Dismissal, removal or reduction in rank of persons employed in civil capacities",
    category: "Bodies, Services & Emergency",
    hook: "Civil services only (excludes Defence)",
  },
  {
    article: "Article 312",
    provision: "Creation of new All-India Services (IAS, IPS, IFoS)",
    category: "Bodies, Services & Emergency",
    hook: "Initiated ONLY by Rajya Sabha (2/3rd present & voting)",
  },
  {
    article: "Article 315",
    provision:
      "Public Service Commissions for the Union (UPSC) and for the States (SPSC)",
    category: "Bodies, Services & Emergency",
    hook: "315(2) = Joint SPSC by Act of Parliament",
  },
  {
    article: "Article 317",
    provision:
      "Removal and suspension of a member of a Public Service Commission",
    category: "Bodies, Services & Emergency",
    hook: "Removed by President after binding SC inquiry",
  },
  {
    article: "Article 323A",
    provision: "Administrative Tribunals (established only by Parliament)",
    category: "Bodies, Services & Emergency",
    hook: "42nd Amdt 1976; CAT 1985",
  },
  {
    article: "Article 324",
    provision:
      "Superintendence, direction and control of elections vested in Election Commission",
    category: "Bodies, Services & Emergency",
    hook: "Excludes Panchayat/Municipal elections",
  },
  {
    article: "Article 326",
    provision:
      "Elections to Lok Sabha and Assemblies on basis of adult suffrage",
    category: "Bodies, Services & Emergency",
    hook: "61st Amdt 1989 lowered age 21 → 18",
  },
  {
    article: "Article 338",
    provision: "National Commission for Scheduled Castes (NCSC)",
    category: "Bodies, Services & Emergency",
    hook: "338A = NCST (89th); 338B = NCBC (102nd)",
  },
  {
    article: "Article 343",
    provision: "Official language of the Union (Hindi in Devanagari script)",
    category: "Bodies, Services & Emergency",
    hook: "Part XVII; no 'National Language'",
  },
  {
    article: "Article 350B",
    provision: "Special Officer for Linguistic Minorities",
    category: "Bodies, Services & Emergency",
    hook: "Added by 7th Amendment Act, 1956",
  },
  {
    article: "Article 352",
    provision:
      "Proclamation of National Emergency (war, external aggression, armed rebellion)",
    category: "Bodies, Services & Emergency",
    hook: "44th Amdt: 'armed rebellion' + written Cabinet advice",
  },
  {
    article: "Article 356",
    provision:
      "Provisions in case of failure of constitutional machinery in States (President's Rule)",
    category: "Bodies, Services & Emergency",
    hook: "S.R. Bommai 1994: judicially reviewable",
  },
  {
    article: "Article 358",
    provision: "Suspension of provisions of Article 19 during Emergencies",
    category: "Bodies, Services & Emergency",
    hook: "Only for war/external aggression (not armed rebellion)",
  },
  {
    article: "Article 359",
    provision:
      "Suspension of enforcement of Fundamental Rights during Emergencies",
    category: "Bodies, Services & Emergency",
    hook: "Cannot suspend Art 20 & 21 (44th Amdt)",
  },
  {
    article: "Article 360",
    provision: "Provisions as to Financial Emergency (never imposed in India)",
    category: "Bodies, Services & Emergency",
    hook: "No max duration once approved by both Houses",
  },
  {
    article: "Article 368",
    provision:
      "Power of Parliament to amend the Constitution and procedure therefor",
    category: "Bodies, Services & Emergency",
    hook: "Part XX; limited by Basic Structure (1973)",
  },
];

export type PartCard = {
  part: string;
  provision: string;
  articles: string;
  hook: string;
};

export const PARTS_DATA: PartCard[] = [
  {
    part: "Part I",
    provision: "The Union and its Territory",
    articles: "Art 1–4",
    hook: "Art 1: India, that is Bharat; Art 3: new States by simple majority",
  },
  {
    part: "Part II",
    provision: "Citizenship",
    articles: "Art 5–11",
    hook: "Single citizenship; Art 11 empowers Parliament (Citizenship Act 1955)",
  },
  {
    part: "Part III",
    provision: "Fundamental Rights",
    articles: "Art 12–35",
    hook: "Magna Carta of India; justiciable; borrowed from USA",
  },
  {
    part: "Part IV",
    provision: "Directive Principles of State Policy (DPSP)",
    articles: "Art 36–51",
    hook: "Non-justiciable; borrowed from Ireland; Ambedkar's 'novel feature'",
  },
  {
    part: "Part IVA",
    provision: "Fundamental Duties",
    articles: "Art 51A",
    hook: "Added by 42nd Amdt 1976 (Swaran Singh Committee); 11th duty by 86th Amdt",
  },
  {
    part: "Part V",
    provision: "The Union (Executive, Parliament, SC & CAG)",
    articles: "Art 52–151",
    hook: "President, PM/CoM, Parliament, Supreme Court (124–147), CAG (148–151)",
  },
  {
    part: "Part VI",
    provision: "The States (Governor, Legislature, HC & Subordinate Courts)",
    articles: "Art 152–237",
    hook: "Mirrors Part V at state level; High Courts (214–231)",
  },
  {
    part: "Part VII",
    provision: "States in Part B of First Schedule (Repealed)",
    articles: "Art 238 (Repealed)",
    hook: "Only repealed Part — omitted by 7th Constitutional Amendment Act, 1956",
  },
  {
    part: "Part VIII",
    provision: "The Union Territories",
    articles: "Art 239–242",
    hook: "Art 239AA: Special status for Delhi (69th Amdt 1991)",
  },
  {
    part: "Part IX",
    provision: "The Panchayats",
    articles: "Art 243–243O",
    hook: "Added by 73rd Amdt 1992; paired with 11th Schedule (29 subjects)",
  },
  {
    part: "Part IXA",
    provision: "The Municipalities",
    articles: "Art 243P–243ZG",
    hook: "Added by 74th Amdt 1992; paired with 12th Schedule (18 subjects)",
  },
  {
    part: "Part IXB",
    provision: "The Co-operative Societies",
    articles: "Art 243ZH–243ZT",
    hook: "Added by 97th Amdt 2011; Rajendra N. Shah (2021) struck down state part",
  },
  {
    part: "Part X",
    provision: "The Scheduled and Tribal Areas",
    articles: "Art 244–244A",
    hook: "Links to 5th Schedule (Scheduled Areas) & 6th Schedule (AMTM)",
  },
  {
    part: "Part XI",
    provision: "Relations between the Union and the States",
    articles: "Art 245–263",
    hook: "Legislative (245–255) + Administrative (256–263, incl. Inter-State Council)",
  },
  {
    part: "Part XII",
    provision: "Finance, Property, Contracts and Suits",
    articles: "Art 264–300A",
    hook: "Finance Commission (280), GST Council (279A), Right to Property (300A)",
  },
  {
    part: "Part XIII",
    provision: "Trade, Commerce and Intercourse within India",
    articles: "Art 301–307",
    hook: "Art 301: freedom of trade throughout India (inspired by Australia)",
  },
  {
    part: "Part XIV",
    provision: "Services under the Union and the States",
    articles: "Art 308–323",
    hook: "All-India Services (Art 312) + UPSC/SPSC (Art 315–323)",
  },
  {
    part: "Part XIVA",
    provision: "Tribunals",
    articles: "Art 323A–323B",
    hook: "Added by 42nd Amdt 1976; 323A (Admin, Parliament only) vs 323B (Other)",
  },
  {
    part: "Part XV",
    provision: "Elections",
    articles: "Art 324–329A",
    hook: "Election Commission (324) + Adult Suffrage (326, 61st Amdt: 21 → 18)",
  },
  {
    part: "Part XVI",
    provision: "Special Provisions relating to Certain Classes",
    articles: "Art 330–342A",
    hook: "SC/ST reservation in LS/Assemblies, NCSC (338), NCST (338A), NCBC (338B)",
  },
  {
    part: "Part XVII",
    provision: "Official Language",
    articles: "Art 343–351",
    hook: "Union language (343), SC/HC language (348), Linguistic Minorities (350B)",
  },
  {
    part: "Part XVIII",
    provision: "Emergency Provisions",
    articles: "Art 352–360",
    hook: "National (352), President's Rule (356), Financial (360)",
  },
  {
    part: "Part XIX",
    provision: "Miscellaneous",
    articles: "Art 361–367",
    hook: "Art 361: Protection of President and Governors",
  },
  {
    part: "Part XX",
    provision: "Amendment of the Constitution",
    articles: "Art 368",
    hook: "Single-article Part; borrowed from South Africa",
  },
  {
    part: "Part XXI",
    provision: "Temporary, Transitional and Special Provisions",
    articles: "Art 369–392",
    hook: "Art 370 (J&K), Art 371–371J (special provisions for 12 states)",
  },
  {
    part: "Part XXII",
    provision: "Short title, commencement, authoritative Hindi text & repeals",
    articles: "Art 393–395",
    hook: "Art 394: 16 articles came into force on 26 Nov 1949",
  },
];

export type ScheduleCard = {
  schedule: string;
  provision: string;
  details: string;
  hook: string;
};

export const SCHEDULES_DATA: ScheduleCard[] = [
  {
    schedule: "1st Schedule",
    provision: "Names of States & Union Territories and their territorial extent",
    details: "Art 1 & Art 4",
    hook: "TEARS OF OLD PM — T (Territories): amended whenever a State/UT changes",
  },
  {
    schedule: "2nd Schedule",
    provision: "Emoluments, allowances and privileges of constitutional dignitaries",
    details: "President, Governors, Speakers/Chairmen, SC/HC Judges, CAG",
    hook: "TEARS OF OLD PM — E (Emoluments); excludes PM, MPs & UPSC Chairman",
  },
  {
    schedule: "3rd Schedule",
    provision: "Forms of Oaths or Affirmations",
    details: "Ministers, MPs/MLAs, SC/HC Judges, CAG",
    hook: "TEARS OF OLD PM — A (Affirmations); excludes President (60), VP (69), Governor (159)",
  },
  {
    schedule: "4th Schedule",
    provision: "Allocation of seats in the Rajya Sabha to States and UTs",
    details: "Art 4(1) & Art 80(2)",
    hook: "TEARS OF OLD PM — R (Rajya Sabha); based on population, not equal like US Senate",
  },
  {
    schedule: "5th Schedule",
    provision: "Administration and control of Scheduled Areas and Scheduled Tribes",
    details: "Art 244(1) — 10 States (non-AMTM); Tribes Advisory Council",
    hook: "TEARS OF OLD PM — S (Scheduled Areas); Governor reports to President",
  },
  {
    schedule: "6th Schedule",
    provision: "Administration of Tribal Areas in Assam, Meghalaya, Tripura & Mizoram",
    details: "Art 244(2) & 275(1) — Autonomous District Councils",
    hook: "TEARS OF OLD PM — O (Other Tribal Areas); Hook: 'AMTM' (no Manipur/Nagaland!)",
  },
  {
    schedule: "7th Schedule",
    provision: "Division of powers: Union, State and Concurrent Lists",
    details: "Art 246 — Union (98), State (59), Concurrent (52)",
    hook: "TEARS OF OLD PM — F (Federal Lists); residuary powers with Centre (Art 248)",
  },
  {
    schedule: "8th Schedule",
    provision: "Languages recognized by the Constitution (22 languages)",
    details: "Originally 14; added by 21st (Sindhi), 71st (KMN), 92nd (BDMS) Amdts",
    hook: "TEARS OF OLD PM — O (Official Languages); English is NOT in 8th Schedule",
  },
  {
    schedule: "9th Schedule",
    provision: "Acts & Regulations protected from judicial review (land reforms)",
    details: "Added by 1st Amendment Act, 1951 (Art 31B)",
    hook: "TEARS OF OLD PM — L (Land Reforms); I.R. Coelho (2007): open to review post-1973",
  },
  {
    schedule: "10th Schedule",
    provision: "Disqualification on ground of defection (Anti-Defection Law)",
    details: "Added by 52nd Amendment Act, 1985; Presiding Officer decides",
    hook: "TEARS OF OLD PM — D (Defection); 91st Amdt (2003) deleted 1/3rd split rule",
  },
  {
    schedule: "11th Schedule",
    provision: "Powers, authority and responsibilities of Panchayats (29 matters)",
    details: "Added by 73rd Amendment Act, 1992 (Art 243G)",
    hook: "TEARS OF OLD PM — P (Panchayats); Part IX",
  },
  {
    schedule: "12th Schedule",
    provision: "Powers, authority and responsibilities of Municipalities (18 matters)",
    details: "Added by 74th Amendment Act, 1992 (Art 243W)",
    hook: "TEARS OF OLD PM — M (Municipalities); Part IXA",
  },
];
