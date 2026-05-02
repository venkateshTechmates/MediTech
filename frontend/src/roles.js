// Role → set of route prefixes that role can see / access.
// `admin` always sees everything.

export const ROLES = [
  "admin", "doctor", "nurse", "receptionist", "pharmacist", "lab_tech", "billing",
  "compliance_officer", "charge_nurse", "ed_physician", "surgeon", "radiologist",
  "pharmacy_tech", "respiratory_therapist", "social_worker", "case_manager",
  "transport_porter", "evs_staff", "security_officer", "bio_med_engineer",
  "infection_preventionist", "coder", "hr_credentialing", "ai_engineer",
  "patient", "family_proxy", "vendor", "super_user",
];

export const ROLE_LABELS = {
  admin: "Administrator",
  doctor: "Doctor",
  nurse: "Nurse",
  receptionist: "Receptionist",
  pharmacist: "Pharmacist",
  lab_tech: "Lab Technician",
  billing: "Billing",
  compliance_officer: "Compliance Officer",
  charge_nurse: "Charge Nurse",
  ed_physician: "ED Physician",
  surgeon: "Surgeon",
  radiologist: "Radiologist",
  pharmacy_tech: "Pharmacy Tech",
  respiratory_therapist: "Respiratory Therapist",
  social_worker: "Social Worker",
  case_manager: "Case Manager",
  transport_porter: "Transport Porter",
  evs_staff: "EVS Staff",
  security_officer: "Security Officer",
  bio_med_engineer: "Bio-Med Engineer",
  infection_preventionist: "Infection Preventionist",
  coder: "Medical Coder",
  hr_credentialing: "HR / Credentialing",
  ai_engineer: "AI Engineer",
  patient: "Patient",
  family_proxy: "Family Proxy",
  vendor: "Vendor",
  super_user: "Super User",
};

const ALL_PATHS = "*";

export const ROLE_ROUTES = {
  admin: ALL_PATHS,
  super_user: ALL_PATHS,
  compliance_officer: ["/", "/audit", "/settings", "/patients"],
  doctor: [
    "/", "/operations", "/patients", "/calendar", "/appointments", "/beds", "/er",
    "/surgeries", "/lab", "/prescriptions", "/orders", "/messages", "/referrals",
  ],
  ed_physician: [
    "/", "/operations", "/patients", "/er", "/beds", "/orders", "/lab", "/prescriptions",
  ],
  surgeon: ["/", "/patients", "/calendar", "/surgeries", "/orders", "/lab", "/messages"],
  radiologist: ["/", "/patients", "/lab"],
  charge_nurse: [
    "/", "/operations", "/patients", "/calendar", "/beds", "/er", "/transport", "/messages", "/appointments", "/orders",
  ],
  nurse: ["/", "/patients", "/calendar", "/beds", "/er", "/transport", "/messages", "/appointments", "/orders"],
  receptionist: ["/", "/patients", "/calendar", "/appointments", "/referrals"],
  pharmacist: ["/", "/pharmacy", "/prescriptions", "/orders"],
  pharmacy_tech: ["/", "/pharmacy"],
  lab_tech: ["/", "/lab", "/blood-bank"],
  billing: ["/", "/billing", "/claims"],
  coder: ["/", "/billing", "/claims"],
  hr_credentialing: ["/", "/staff", "/training"],
  transport_porter: ["/", "/transport"],
  evs_staff: ["/", "/beds"],
  security_officer: ["/"],
  bio_med_engineer: ["/", "/assets"],
  infection_preventionist: ["/", "/patients", "/beds", "/er"],
  respiratory_therapist: ["/", "/patients"],
  social_worker: ["/", "/patients", "/referrals"],
  case_manager: ["/", "/patients", "/referrals"],
  ai_engineer: ["/", "/operations"],
  patient: ["/"],
  family_proxy: ["/"],
  vendor: ["/"],
};

export function canAccess(role, path) {
  const allowed = ROLE_ROUTES[role];
  if (!allowed) return false;
  if (allowed === ALL_PATHS) return true;
  return allowed.some((p) => path === p || path.startsWith(p + "/"));
}
