export type StaffRole = "agent" | "expeditor" | "supervisor";

export type StaffRosterTarget = {
  branch: "Andijon" | "Namangan";
  role: StaffRole;
  name: string;
  code: string;
  login: string;
  phone?: string;
  nameMatchers: string[];
  supervisorLogin?: string;
};

/** Rasmdagi Andijon/Namangan rostery. */
export const ANDIJON_NAMANGAN_STAFF_TARGETS: StaffRosterTarget[] = [
  {
    branch: "Andijon",
    role: "agent",
    name: "Jo'rayeva Zulayxo",
    code: "PMAND002",
    login: "pmand002",
    phone: "+998903830709",
    nameMatchers: ["jo'rayeva", "jorayeva", "zulayxo"],
    supervisorLogin: "9115"
  },
  {
    branch: "Andijon",
    role: "agent",
    name: "Ismoilova Mehriniso",
    code: "PMAND003",
    login: "pmand003",
    phone: "+998954772890",
    nameMatchers: ["ismoilova", "mehriniso"],
    supervisorLogin: "9115"
  },
  {
    branch: "Andijon",
    role: "agent",
    name: "Xoliqova O'g'iloy",
    code: "PMAND004",
    login: "pmand004",
    phone: "+998979997745",
    nameMatchers: ["xoliqova", "og'iloy", "ogiloy"],
    supervisorLogin: "9115"
  },
  {
    branch: "Andijon",
    role: "agent",
    name: "Sagriddinova Azizaxon",
    code: "PMAND005",
    login: "pmand005",
    phone: "+998914989115",
    nameMatchers: ["sagriddinova", "saqriddinova", "azizaxon"],
    supervisorLogin: "9115"
  },
  {
    branch: "Andijon",
    role: "agent",
    name: "Abdullayev Raxmatillo",
    code: "PMAND006",
    login: "pmand006",
    phone: "+998335541187",
    nameMatchers: ["abdullayev"],
    supervisorLogin: "1583"
  },
  {
    branch: "Andijon",
    role: "agent",
    name: "Mirzaraimov Bexzodbek",
    code: "PMAND007",
    login: "pmand007",
    phone: "+998877879200",
    nameMatchers: ["mirzaraimov"],
    supervisorLogin: "1583"
  },
  {
    branch: "Andijon",
    role: "agent",
    name: "Nomonov Javoxirbek",
    code: "PMAND008",
    login: "pmand008",
    phone: "+998995360102",
    nameMatchers: ["nomonov", "no'monov"],
    supervisorLogin: "1583"
  },
  {
    branch: "Andijon",
    role: "agent",
    name: "Usmonov Raxmatullo",
    code: "PMAND009",
    login: "pmand009",
    phone: "+998996107779",
    nameMatchers: ["usmonov"],
    supervisorLogin: "1583"
  },
  {
    branch: "Andijon",
    role: "agent",
    name: "Vakant",
    code: "PMAND001",
    login: "pmand001",
    phone: "+998900000001",
    nameMatchers: ["vakant", "vacant"],
    supervisorLogin: "9115"
  },
  {
    branch: "Andijon",
    role: "expeditor",
    name: "G'ulomov Xayotbek",
    code: "ANDEX001",
    login: "3232",
    phone: "+998934453232",
    nameMatchers: ["g'ulomov", "gulomov", "xayotbek"]
  },
  {
    branch: "Andijon",
    role: "expeditor",
    name: "Kamolov Ismoiljon",
    code: "ANDEX002",
    login: "4242",
    phone: "+998901700881",
    nameMatchers: ["kamolov"]
  },
  {
    branch: "Andijon",
    role: "expeditor",
    name: "Sotvoldiyev Foziljon",
    code: "ANDEX003",
    login: "2424",
    phone: "+998941273433",
    nameMatchers: ["sotvoldiyev fozil", "foziljon"]
  },
  {
    branch: "Andijon",
    role: "expeditor",
    name: "Sotvoldiyev Ismoiljon",
    code: "ANDEX004",
    login: "5252",
    phone: "+998944353887",
    nameMatchers: ["sotvoldiyev ismoil"]
  },
  {
    branch: "Andijon",
    role: "supervisor",
    name: "Yoldasheva Yulduz",
    code: "ANDSV001",
    login: "9115",
    nameMatchers: ["yoldasheva", "yo'ldasheva", "yulduz"]
  },
  {
    branch: "Andijon",
    role: "supervisor",
    name: "Kamolova Zumradxon",
    code: "ANDSV002",
    login: "1583",
    nameMatchers: ["kamolova", "zumrad"]
  },
  {
    branch: "Namangan",
    role: "agent",
    name: "Nabiyev Muxammad",
    code: "PMNAM002",
    login: "pmnam002",
    phone: "+998911867170",
    nameMatchers: ["nabiyev"],
    supervisorLogin: "1001"
  },
  {
    branch: "Namangan",
    role: "agent",
    name: "Abdupattayev Abdulaziz",
    code: "PMNAM003",
    login: "pmnam003",
    phone: "+998993224252",
    nameMatchers: ["abdupattayev", "abduputtayev"],
    supervisorLogin: "1001"
  },
  {
    branch: "Namangan",
    role: "agent",
    name: "Rahmanov Rasul",
    code: "PMNAM004",
    login: "pmnam004",
    phone: "+998913694640",
    nameMatchers: ["rahmanov", "raxmonov"],
    supervisorLogin: "1001"
  },
  {
    branch: "Namangan",
    role: "agent",
    name: "Tojibayev Osim",
    code: "PMNAM005",
    login: "pmnam005",
    phone: "+998950911001",
    nameMatchers: ["tojibayev", "tojiboev", "tojibaev"],
    supervisorLogin: "1001"
  },
  {
    branch: "Namangan",
    role: "agent",
    name: "Xojiyev Akram",
    code: "PMNAM006",
    login: "pmnam006",
    phone: "+998936044055",
    nameMatchers: ["xojiyev"],
    supervisorLogin: "1001"
  },
  {
    branch: "Namangan",
    role: "agent",
    name: "Nematullaev Habibullo",
    code: "PMNAM010",
    login: "pmnam010",
    phone: "+998913511141",
    nameMatchers: ["nematullaev", "нематуллаев"],
    supervisorLogin: "1001"
  },
  {
    branch: "Namangan",
    role: "agent",
    name: "Vakant",
    code: "PMNAM007",
    login: "pmnam007",
    phone: "+998900000007",
    nameMatchers: ["vakant", "vacant"],
    supervisorLogin: "1001"
  },
  {
    branch: "Namangan",
    role: "supervisor",
    name: "DILSHOD",
    code: "NAMSV001",
    login: "1001",
    nameMatchers: ["dilshod"]
  },
  {
    branch: "Namangan",
    role: "expeditor",
    name: "Baxritdinov Shavkat",
    code: "NAMEX001",
    login: "shavkat",
    phone: "+998973708883",
    nameMatchers: ["baxritdinov", "shavkat"]
  },
  {
    branch: "Namangan",
    role: "expeditor",
    name: "Nomanov Muhammadnosir",
    code: "NAMEX002",
    login: "ozod",
    phone: "+998772351001",
    nameMatchers: ["nomanov", "muhammadnosir", "ozod"]
  }
];

export function staffNameNorm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[''`ʻʼ‘’]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function staffNameMatches(name: string, matchers: string[]): boolean {
  const n = staffNameNorm(name);
  return matchers.some((m) => n.includes(staffNameNorm(m)));
}
