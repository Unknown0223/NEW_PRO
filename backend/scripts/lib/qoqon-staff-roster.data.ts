import { staffNameMatches } from "./andijon-namangan-staff-roster.data";

export type QoqonStaffRole = "agent" | "expeditor" | "supervisor";

export type QoqonStaffRosterTarget = {
  role: QoqonStaffRole;
  name: string;
  code: string;
  login: string;
  phone?: string;
  nameMatchers: string[];
};

/** SalesDoc Qoqon roster — login/parol shu yerda o‘zgarmaydi, faqat moslash. */
export const QOQON_STAFF_TARGETS: QoqonStaffRosterTarget[] = [
  {
    role: "supervisor",
    name: "Shaxnoza Saliyeva",
    code: "PMQQ001",
    login: "451252",
    nameMatchers: ["saliyeva", "shaxnoza", "shahnoza"]
  },
  {
    role: "agent",
    name: "Shermatov Masudjon",
    code: "PMQQ002",
    login: "pmqq002",
    phone: "994507777398",
    nameMatchers: ["shermatov"]
  },
  {
    role: "agent",
    name: "Baratov Rashidjon",
    code: "PMQQ003",
    login: "343251",
    phone: "998880551544",
    nameMatchers: ["baratov"]
  },
  {
    role: "agent",
    name: "Yo'ldoshev Abdulaziz",
    code: "PMQQ004",
    login: "436221",
    phone: "998916849011",
    nameMatchers: ["yo'ldoshev", "yoldoshev", "abdulaziz"]
  },
  {
    role: "agent",
    name: "Vakant",
    code: "PMQQ005",
    login: "77777",
    phone: "998777777777",
    nameMatchers: ["vakant"]
  },
  {
    role: "agent",
    name: "Nasriddinov Samadxon",
    code: "PMQQ006",
    login: "352541",
    phone: "998912019050",
    nameMatchers: ["nasriddinov"]
  },
  {
    role: "expeditor",
    name: "Maxamatkulov Muminjon",
    code: "QQEX001",
    login: "243513",
    phone: "998917507236",
    nameMatchers: ["maxamatkulov", "muminjon"]
  },
  {
    role: "expeditor",
    name: "Pirmatov Jamoliddin",
    code: "QQEX002",
    login: "6234534",
    phone: "998908502902",
    nameMatchers: ["pirmatov"]
  },
  {
    role: "expeditor",
    name: "Otajonov O'rinboy",
    code: "QQEX003",
    login: "4445",
    phone: "998902934445",
    nameMatchers: ["otajonov"]
  }
];

export { staffNameMatches };
