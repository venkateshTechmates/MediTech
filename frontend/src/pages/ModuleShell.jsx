import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, fmtAgo, fmtDate, fmtMoney } from "../api";
import { Card, PageHeader, StatusChip, Button } from "../components/ui";
import { MODULES_BY_SLUG } from "../modulesCatalog";

// Map mock slugs to a "data feed" — what backend collection drives this shell
const FEEDS = {
  // ER / trauma / urgent
  pediatric_er_mission_control: { kind: "er" },
  pediatric_emergency_mission_control: { kind: "er" },
  trauma_room_management: { kind: "er", title: "Trauma Rooms" },
  trauma_team_coordination: { kind: "er", title: "Trauma Team" },
  urgent_clinical_alerts: { kind: "events", filter: "clinical", title: "Urgent Clinical Alerts" },
  urgent_ai_clinical_alerts: { kind: "events", filter: "clinical", title: "Urgent AI Alerts" },
  urgent_trauma_alert_surgeon_view: { kind: "er", title: "Trauma Alerts" },

  // Specialty: cardiology, neurology, oncology — all show patients + vitals + appts
  cardiology_care_center: { kind: "specialty", focus: "Cardiology" },
  cardiology_telemetry_command_center: { kind: "specialty", focus: "Cardiology Telemetry" },
  cardiology_compliance_deep_dive: { kind: "compliance", focus: "Cardiology" },
  neurology_stroke_center: { kind: "specialty", focus: "Neurology" },
  acute_neurology_stroke_mission_control_1: { kind: "specialty", focus: "Stroke" },
  acute_neurology_stroke_mission_control_2: { kind: "specialty", focus: "Stroke" },
  oncology_clinical_suite: { kind: "specialty", focus: "Oncology" },
  oncology_infusion_command_hub_1: { kind: "specialty", focus: "Oncology Infusion" },
  oncology_infusion_command_hub_2: { kind: "specialty", focus: "Oncology Infusion" },
  pediatric_oncology_specialty_care_hub: { kind: "specialty", focus: "Pediatric Oncology" },
  pediatric_health_center: { kind: "specialty", focus: "Pediatrics" },
  neonatal_icu_nicu_command_center_1: { kind: "specialty", focus: "NICU" },
  neonatal_icu_nicu_command_center_2: { kind: "specialty", focus: "NICU" },
  nicu_command_center: { kind: "specialty", focus: "NICU" },
  nicu_family_connection_portal: { kind: "specialty", focus: "NICU Family" },
  maternity_l_d_command_center: { kind: "specialty", focus: "Maternity / L&D" },
  nephrology_dialysis_suite: { kind: "specialty", focus: "Nephrology" },
  nephrology_dialysis_command_center_1: { kind: "specialty", focus: "Nephrology" },
  nephrology_dialysis_command_center_2: { kind: "specialty", focus: "Nephrology" },
  transplant_coordination_center: { kind: "specialty", focus: "Transplant" },
  transplant_coordination_procurement_hub_1: { kind: "specialty", focus: "Transplant" },
  transplant_coordination_procurement_hub_2: { kind: "specialty", focus: "Transplant" },
  behavioral_health_portal: { kind: "specialty", focus: "Behavioral Health" },
  behavioral_health_psychiatry_workspace: { kind: "specialty", focus: "Psychiatry" },
  geriatric_care_long_term_management: { kind: "specialty", focus: "Geriatric" },
  rehabilitation_care_suite: { kind: "specialty", focus: "Rehabilitation" },
  pt_rehabilitation_command_center: { kind: "specialty", focus: "PT Rehab" },
  internal_medicine_rounding_hub: { kind: "specialty", focus: "Internal Medicine" },
  genomic_medicine_lab: { kind: "specialty", focus: "Genomic Medicine" },
  genomic_medicine_precision_care_hub_1: { kind: "specialty", focus: "Genomic Precision" },
  genomic_medicine_precision_care_hub_2: { kind: "specialty", focus: "Genomic Precision" },
  bioethics_palliative_care: { kind: "specialty", focus: "Palliative" },
  bioethics_palliative_care_command_hub: { kind: "specialty", focus: "Palliative" },
  bioethics_ethics_consultation_workspace: { kind: "specialty", focus: "Bioethics" },
  telehealth_remote_monitoring_hub: { kind: "specialty", focus: "Telehealth" },
  virtual_care_station: { kind: "specialty", focus: "Virtual Care" },
  home_health_management: { kind: "specialty", focus: "Home Health" },
  home_health_remote_nursing_hub: { kind: "specialty", focus: "Home Health" },

  // OPD / discharge / consult
  opd_management: { kind: "appointments", title: "OPD Queue" },
  patient_discharge_workflow: { kind: "discharge" },
  patient_discharge_summary: { kind: "discharge" },
  admissions_transfer_command_center: { kind: "patients", filter: "active" },
  patient_dashboard_overview: { kind: "patients" },
  diagnosis_consultation_workspace: { kind: "appointments" },
  patient_diagnostics: { kind: "labs" },
  care_team_huddle: { kind: "staff" },
  patient_vital_monitor: { kind: "vitals" },
  patient_vital_monitor_v2: { kind: "vitals" },
  mobile_patient_risk_profile: { kind: "patients" },
  patient_ai_risk_analysis_profile: { kind: "patients" },
  daily_schedule: { kind: "appointments" },
  doctor_schedule_calendar: { kind: "appointments" },
  patient_appointment_booking: { kind: "appointments" },
  my_appointments_booking: { kind: "appointments" },

  // Diagnostics
  lab_specimen_tracking_accessioning: { kind: "labs" },
  laboratory_information_system_lis_dashboard: { kind: "labs" },
  radiology_diagnostic_worklist: { kind: "labs", filter: "imaging" },
  radiology_asset_modality_management: { kind: "assets", filter: "medical_device" },
  health_records_lab_results: { kind: "labs", filter: "resulted" },
  mobile_results_viewer: { kind: "labs", filter: "resulted" },

  // Pharmacy / supply
  pharmacy_stock_management: { kind: "pharmacy" },
  pharmacy_supply_chain_hub: { kind: "pharmacy" },
  supply_chain_procurement_hub: { kind: "pharmacy" },
  strategic_procurement_hub: { kind: "pharmacy" },
  vendor_relations_sla_management_hub: { kind: "pharmacy" },
  dietary_nutrition_services: { kind: "pharmacy" },
  dietary_nutrition_services_hub: { kind: "pharmacy" },

  // Surgical
  surgical_suite_or_command_center_1: { kind: "surgeries" },
  surgical_suite_or_command_center_2: { kind: "surgeries" },
  surgical_operations_hub: { kind: "surgeries" },
  surgical_robotics_suite: { kind: "surgeries" },
  sterile_processing_hub: { kind: "assets", filter: "facility" },
  sterile_processing_surgical_logistics: { kind: "assets", filter: "facility" },
  sterile_processing_surgical_logistics_hub_1: { kind: "assets", filter: "facility" },
  sterile_processing_surgical_logistics_hub_2: { kind: "assets", filter: "facility" },

  // Operations
  hospital_flow_analytics: { kind: "summary" },
  operational_efficiency_cost_analysis: { kind: "billing" },
  staffing_equilibrium_command_center: { kind: "staff" },
  transport_dispatch_mobile: { kind: "transport" },
  transport_staff_mobile_dashboard: { kind: "transport" },
  regional_bed_command_center: { kind: "beds" },
  regional_capacity_transfer_command: { kind: "beds" },
  global_logistics_referral_map: { kind: "referrals" },
  facility_maintenance_mobile: { kind: "assets", filter: "facility" },
  clinical_engineering_asset_management: { kind: "assets", filter: "medical_device" },
  medical_device_iot_monitoring: { kind: "assets", filter: "iot" },
  environmental_services_hospitality_command: { kind: "assets" },
  environmental_services_hospitality_hub: { kind: "assets" },
  security_surveillance_command: { kind: "events" },
  security_surveillance_command_hub_1: { kind: "events" },
  security_surveillance_command_hub_2: { kind: "events" },
  infection_control_mission_control: { kind: "events" },
  infection_control_bio_surveillance_hub_1: { kind: "events" },
  infection_control_bio_surveillance_hub_2: { kind: "events" },
  enterprise_system_status_performance: { kind: "summary" },
  integrations_interoperability_hub: { kind: "events" },
  api_developer_management: { kind: "events" },
  cybersecurity_threat_intelligence: { kind: "events" },

  // Finance
  billing_payments_mobile: { kind: "invoices" },
  payer_insurance_contract_workspace: { kind: "claims" },
  revenue_cycle_intelligence: { kind: "billing" },
  revenue_cycle_performance_analytics: { kind: "billing" },
  financial_auditing_revenue_cycle: { kind: "claims" },
  financial_transaction_audit_deep_dive: { kind: "invoices" },
  medical_coding_documentation: { kind: "invoices" },

  // HR / training / compliance
  secure_patient_doctor_chat: { kind: "messages" },
  human_resources_credentialing_hub_1: { kind: "staff" },
  human_resources_credentialing_hub_2: { kind: "staff" },
  human_resources_staffing_hub: { kind: "staff" },
  medical_staff_credentialing: { kind: "doctors" },
  staff_resource_management_1: { kind: "staff" },
  staff_resource_management_2: { kind: "staff" },
  staff_resource_documentation_center: { kind: "training" },
  active_training_module_hipaa_refresher: { kind: "training" },
  course_completion_certificate: { kind: "training" },
  manager_approval_training_certifications: { kind: "training" },
  meditech_staff_orientation_onboarding: { kind: "training" },
  medical_education_residency_portal: { kind: "training" },
  policy_protocol_library: { kind: "training" },
  clinical_knowledge_documentation_hub: { kind: "training" },
  clinical_quality_peer_review_hub: { kind: "training" },
  clinical_advisory_feedback_portal: { kind: "events" },
  patient_safety_quality_hub: { kind: "events" },
  safety_quality_command: { kind: "events" },
  compliance_oversight_analytics: { kind: "training" },
  system_administration_compliance: { kind: "training" },
  regulatory_export_center: { kind: "training" },
  legal_risk_compliance: { kind: "training" },

  // Executive / analytics
  executive_leadership_dashboard: { kind: "summary" },
  predictive_health_intelligence_dashboard: { kind: "summary" },
  patient_experience_intelligence: { kind: "events" },
  patient_experience_advocacy_intelligence: { kind: "events" },
  patient_sentiment_hub: { kind: "events" },
  service_feedback_survey: { kind: "events" },
  feedback_confirmation_impact: { kind: "events" },
  participant_feedback_insights_dashboard: { kind: "events" },

  // AI / research
  ai_model_performance_management: { kind: "summary" },
  ai_model_retraining_deployment_workspace: { kind: "summary" },
  ai_intervention_audit_oversight: { kind: "events" },
  ai_rationale_transparency_deep_dive: { kind: "events" },
  ai_smart_assign_configuration: { kind: "summary" },
  ai_notification_preferences: { kind: "summary" },
  ai_research_experimentation_lab: { kind: "summary" },
  proactive_ai_intervention: { kind: "events" },
  model_governance_compliance_report: { kind: "summary" },
  ai_powered_trial_matching_assistant: { kind: "patients" },
  clinical_research_trials_hub: { kind: "patients" },
  clinical_research_irb_oversight_hub: { kind: "patients" },
  clinical_trial_discovery_portal: { kind: "patients" },
  trial_detail_enrollment_flow: { kind: "patients" },
  trial_enrollment_analytics: { kind: "summary" },
  trial_recruitment_intelligence: { kind: "patients" },
  research_participant_profile: { kind: "patients" },

  // Population / community
  population_health_analytics: { kind: "summary" },
  population_health_predictive_trends: { kind: "summary" },
  population_health_chronic_disease_management: { kind: "patients" },
  regional_public_health_dashboard: { kind: "summary" },
  community_impact_dashboard: { kind: "summary" },
  community_wellness_portal: { kind: "events" },
  community_partner_portal: { kind: "events" },
  community_resource_directory: { kind: "events" },
  sdoh_clinical_screening_suite: { kind: "patients" },
  sdoh_executive_impact_report: { kind: "summary" },
  sdoh_referral_impact_report: { kind: "referrals" },
  outreach_campaign_manager: { kind: "events" },

  // Patient portal / mobile
  patient_dashboard_mobile: { kind: "patients" },
  my_health_records_mobile: { kind: "labs" },
  post_care_instructions: { kind: "events" },
  care_update_preferences: { kind: "events" },
  family_patient_care_tracker: { kind: "patients" },

  // Implementation / launch
  go_live_hyper_care_command_center: { kind: "summary" },
  system_go_live_countdown: { kind: "summary" },
  launch_day_executive_summary: { kind: "summary" },
  launch_performance_executive_oversight: { kind: "summary" },
  departmental_launch_readiness_tracker: { kind: "summary" },
  post_implementation_review_feedback: { kind: "events" },
  steady_state_transition_roadmap: { kind: "summary" },
  partner_onboarding_setup: { kind: "training" },
};

export default function ModuleShell() {
  const { slug } = useParams();
  const meta = MODULES_BY_SLUG[slug];
  const feed = FEEDS[slug] || { kind: "summary" };
  const [data, setData] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        switch (feed.kind) {
          case "patients": {
            const r = await api.get("/patients", { params: { limit: 50 } });
            setData({ rows: r.data });
            break;
          }
          case "appointments": {
            const r = await api.get("/appointments");
            setData({ rows: r.data });
            break;
          }
          case "er": {
            const r = await api.get("/er/visits");
            setData({ rows: r.data });
            break;
          }
          case "labs": {
            const params = {};
            if (feed.filter === "imaging") params.panel = "imaging";
            if (feed.filter === "resulted") params.status = "resulted";
            const r = await api.get("/lab/orders", { params });
            setData({ rows: r.data });
            break;
          }
          case "pharmacy": {
            const r = await api.get("/pharmacy/items");
            setData({ rows: r.data });
            break;
          }
          case "surgeries": {
            const r = await api.get("/surgeries");
            setData({ rows: r.data });
            break;
          }
          case "transport": {
            const r = await api.get("/transport");
            setData({ rows: r.data });
            break;
          }
          case "beds": {
            const [w, b] = await Promise.all([api.get("/wards"), api.get("/beds")]);
            setData({ wards: w.data, beds: b.data });
            break;
          }
          case "staff": {
            const r = await api.get("/staff");
            setData({ rows: r.data });
            break;
          }
          case "doctors": {
            const r = await api.get("/doctors");
            setData({ rows: r.data });
            break;
          }
          case "claims": {
            const r = await api.get("/claims");
            setData({ rows: r.data });
            break;
          }
          case "invoices": {
            const r = await api.get("/invoices");
            setData({ rows: r.data });
            break;
          }
          case "billing": {
            const r = await api.get("/billing/summary");
            setData({ summary: r.data });
            break;
          }
          case "events": {
            const r = await api.get("/dashboard/summary");
            setData({ rows: r.data.activity });
            break;
          }
          case "messages": {
            const r = await api.get("/messages");
            setData({ rows: r.data });
            break;
          }
          case "training": {
            const [c, comp] = await Promise.all([
              api.get("/training/courses"),
              api.get("/training/completions"),
            ]);
            setData({ courses: c.data, completions: comp.data });
            break;
          }
          case "referrals": {
            const r = await api.get("/referrals");
            setData({ rows: r.data });
            break;
          }
          case "assets": {
            const params = feed.filter ? { category: feed.filter } : {};
            const r = await api.get("/assets", { params });
            setData({ rows: r.data });
            break;
          }
          case "vitals": {
            const pats = await api.get("/patients", { params: { status: "active", limit: 6 } });
            const groups = await Promise.all(
              pats.data.map(async (p) => {
                const v = await api.get(`/ehr/patients/${p.id}/vitals`);
                return { patient: p, vitals: v.data };
              })
            );
            setData({ groups });
            break;
          }
          case "discharge": {
            const r = await api.get("/patients", { params: { status: "discharged" } });
            setData({ rows: r.data });
            break;
          }
          case "specialty": {
            const [pats, appts] = await Promise.all([
              api.get("/patients", { params: { limit: 30 } }),
              api.get("/appointments"),
            ]);
            setData({ patients: pats.data.slice(0, 8), appts: appts.data.slice(0, 6) });
            break;
          }
          case "compliance": {
            const r = await api.get("/training/courses");
            setData({ rows: r.data });
            break;
          }
          case "summary":
          default: {
            const [d, b] = await Promise.all([
              api.get("/dashboard/summary"),
              api.get("/billing/summary"),
            ]);
            setData({ dash: d.data, billing: b.data });
          }
        }
      } catch (e) {
        setData({ error: e.message });
      }
    };
    load();
  }, [slug]);

  if (!meta) {
    return (
      <Card><p className="text-slate-500">Unknown module: {slug}</p></Card>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={meta.category || "Module"}
        title={meta.name}
        subtitle={`Backed by live ${feed.kind} data · ${slug}`}
        actions={<Link to="/modules"><Button variant="secondary">All Modules</Button></Link>}
      />

      {!data && <Card><p className="text-slate-500">Loading…</p></Card>}
      {data?.error && <Card><p className="text-rose-600">Error: {data.error}</p></Card>}
      {data && !data.error && <ShellBody feed={feed} data={data} meta={meta} />}
    </>
  );
}

function ShellBody({ feed, data, meta }) {
  switch (feed.kind) {
    case "patients":
    case "discharge":
      return <PatientsTable rows={data.rows} />;
    case "appointments":
      return <AppointmentsTable rows={data.rows} />;
    case "er":
      return <ERTable rows={data.rows} />;
    case "labs":
      return <LabsTable rows={data.rows} />;
    case "pharmacy":
      return <PharmacyTable rows={data.rows} />;
    case "surgeries":
      return <SurgeriesTable rows={data.rows} />;
    case "transport":
      return <TransportTable rows={data.rows} />;
    case "beds":
      return <BedsView wards={data.wards} beds={data.beds} />;
    case "staff":
      return <StaffTable rows={data.rows} />;
    case "doctors":
      return <DoctorsGrid rows={data.rows} />;
    case "claims":
      return <ClaimsTable rows={data.rows} />;
    case "invoices":
      return <InvoicesTable rows={data.rows} />;
    case "billing":
      return <BillingSummary s={data.summary} />;
    case "events":
      return <EventsList rows={data.rows} />;
    case "messages":
      return <MessagesList rows={data.rows} />;
    case "training":
    case "compliance":
      return <CoursesGrid courses={data.courses || data.rows} completions={data.completions || []} />;
    case "referrals":
      return <ReferralsTable rows={data.rows} />;
    case "assets":
      return <AssetsTable rows={data.rows} />;
    case "vitals":
      return <VitalsView groups={data.groups} />;
    case "specialty":
      return <SpecialtyView focus={feed.focus} patients={data.patients} appts={data.appts} />;
    case "summary":
    default:
      return <SummaryView dash={data.dash} billing={data.billing} />;
  }
}

// ---------- Sub-views ----------
function PatientsTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">MRN</th>
            <th className="text-left px-5 py-3">Patient</th>
            <th className="text-left px-5 py-3">Status</th>
            <th className="text-left px-5 py-3">Ward</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className="border-t border-slate-100 hover:bg-teal-50/40">
              <td className="px-5 py-3 font-mono text-xs text-slate-500">{p.mrn}</td>
              <td className="px-5 py-3 font-medium">
                <Link to={`/patients/${p.id}`} className="hover:underline">{p.first_name} {p.last_name}</Link>
              </td>
              <td className="px-5 py-3"><StatusChip status={p.status} /></td>
              <td className="px-5 py-3 text-slate-600">{p.ward ? `${p.ward} · ${p.room || ""}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function AppointmentsTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">When</th>
            <th className="text-left px-5 py-3">Patient</th>
            <th className="text-left px-5 py-3">Doctor</th>
            <th className="text-left px-5 py-3">Reason</th>
            <th className="text-left px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} className="border-t border-slate-100">
              <td className="px-5 py-3">{fmtDate(a.scheduled_at)}</td>
              <td className="px-5 py-3 font-medium">{a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : "—"}</td>
              <td className="px-5 py-3 text-slate-600">{a.doctor?.full_name}</td>
              <td className="px-5 py-3 text-slate-600">{a.reason}</td>
              <td className="px-5 py-3"><StatusChip status={a.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function ERTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">L</th>
            <th className="text-left px-5 py-3">Complaint</th>
            <th className="text-left px-5 py-3">Patient</th>
            <th className="text-left px-5 py-3">Wait</th>
            <th className="text-left px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => (
            <tr key={v.id} className="border-t border-slate-100">
              <td className="px-5 py-3 font-bold">L{v.triage_level}</td>
              <td className="px-5 py-3 text-slate-700">{v.chief_complaint}</td>
              <td className="px-5 py-3">{v.patient ? `${v.patient.first_name} ${v.patient.last_name}` : "Walk-in"}</td>
              <td className="px-5 py-3 text-slate-500">{fmtAgo(v.arrival_at)}</td>
              <td className="px-5 py-3"><StatusChip status={v.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function LabsTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">Test</th>
            <th className="text-left px-5 py-3">Panel</th>
            <th className="text-left px-5 py-3">Status</th>
            <th className="text-left px-5 py-3">Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id} className={`border-t border-slate-100 ${o.flagged ? "bg-rose-50/30" : ""}`}>
              <td className="px-5 py-3 font-medium">{o.test_name}</td>
              <td className="px-5 py-3 capitalize text-slate-600">{o.panel}</td>
              <td className="px-5 py-3"><StatusChip status={o.status} /></td>
              <td className="px-5 py-3 text-slate-600 truncate max-w-md">{o.result_summary || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function PharmacyTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">Drug</th>
            <th className="text-left px-5 py-3">Strength</th>
            <th className="text-right px-5 py-3">On hand</th>
            <th className="text-right px-5 py-3">Reorder</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((it) => (
            <tr key={it.id} className="border-t border-slate-100">
              <td className="px-5 py-3 font-medium">{it.name}</td>
              <td className="px-5 py-3 text-slate-600">{it.strength}</td>
              <td className="px-5 py-3 text-right">{it.on_hand}</td>
              <td className="px-5 py-3 text-right text-slate-500">{it.reorder_level}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function SurgeriesTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">When</th>
            <th className="text-left px-5 py-3">Procedure</th>
            <th className="text-left px-5 py-3">Surgeon</th>
            <th className="text-left px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className="border-t border-slate-100">
              <td className="px-5 py-3">{fmtDate(s.scheduled_at)}</td>
              <td className="px-5 py-3 font-medium">{s.procedure}</td>
              <td className="px-5 py-3 text-slate-600">{s.surgeon?.full_name}</td>
              <td className="px-5 py-3"><StatusChip status={s.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function TransportTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">Patient</th>
            <th className="text-left px-5 py-3">Route</th>
            <th className="text-left px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className="border-t border-slate-100">
              <td className="px-5 py-3 font-medium">{t.patient?.first_name} {t.patient?.last_name}</td>
              <td className="px-5 py-3 text-slate-600">{t.from_location} → {t.to_location}</td>
              <td className="px-5 py-3"><StatusChip status={t.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function BedsView({ wards, beds }) {
  const totals = beds.reduce((acc, b) => { acc[b.status] = (acc[b.status] || 0) + 1; return acc; }, {});
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {Object.entries(totals).map(([k, v]) => (
          <Card key={k} className="!p-4">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">{k}</p>
            <p className="font-display text-2xl font-semibold">{v}</p>
          </Card>
        ))}
      </div>
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {wards.map((w) => {
            const pct = w.capacity ? Math.round((w.occupied / w.capacity) * 100) : 0;
            return (
              <div key={w.id}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{w.name}</span>
                  <span className="font-bold">{pct}% · {w.occupied}/{w.capacity}</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full mt-1">
                  <div className="bg-primary h-full rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}

function StaffTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">Name</th>
            <th className="text-left px-5 py-3">Role</th>
            <th className="text-left px-5 py-3">Department</th>
            <th className="text-left px-5 py-3">On duty</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className="border-t border-slate-100">
              <td className="px-5 py-3 font-medium">{s.full_name}</td>
              <td className="px-5 py-3 capitalize text-slate-600">{s.role}</td>
              <td className="px-5 py-3 text-slate-600">{s.department}</td>
              <td className="px-5 py-3 text-xs">{s.on_duty ? "● On duty" : "○ Off"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function DoctorsGrid({ rows }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
      {rows.map((d) => (
        <Card key={d.id} className="!p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold">
            {d.full_name.split(" ").slice(-1)[0][0]}
          </div>
          <div>
            <p className="font-medium">{d.full_name}</p>
            <p className="text-xs text-slate-500">{d.specialty}</p>
          </div>
        </Card>
      ))}
    </div>
  );
}

function ClaimsTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">Claim</th>
            <th className="text-left px-5 py-3">Payer</th>
            <th className="text-right px-5 py-3">Amount</th>
            <th className="text-left px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className="border-t border-slate-100">
              <td className="px-5 py-3 font-mono text-xs">CLM-{c.id}</td>
              <td className="px-5 py-3">{c.payer}</td>
              <td className="px-5 py-3 text-right font-semibold">{fmtMoney(c.amount)}</td>
              <td className="px-5 py-3"><StatusChip status={c.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function InvoicesTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">Invoice</th>
            <th className="text-right px-5 py-3">Total</th>
            <th className="text-left px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 50).map((i) => (
            <tr key={i.id} className="border-t border-slate-100">
              <td className="px-5 py-3 font-mono text-xs"><Link className="text-primary hover:underline" to={`/billing/invoices/${i.id}`}>{i.number}</Link></td>
              <td className="px-5 py-3 text-right font-semibold">{fmtMoney(i.total)}</td>
              <td className="px-5 py-3"><StatusChip status={i.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function BillingSummary({ s }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {[
        ["Revenue Today", fmtMoney(s.revenue_today)],
        ["Pending", fmtMoney(s.pending_payments)],
        ["Total Collected", fmtMoney(s.total_collected)],
        ["Open Claims", s.open_claims],
      ].map(([l, v]) => (
        <Card key={l}>
          <p className="text-xs text-slate-500">{l}</p>
          <p className="font-display text-2xl font-semibold mt-1">{v}</p>
        </Card>
      ))}
    </div>
  );
}

function EventsList({ rows }) {
  return (
    <Card>
      <div className="space-y-3">
        {rows.map((e) => (
          <div key={e.id} className="flex items-start gap-3 text-sm border-b border-slate-100 pb-3 last:border-0">
            <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2" />
            <div className="flex-1">
              <p className="font-medium">{e.title}</p>
              <p className="text-slate-500">{e.body}</p>
            </div>
            <span className="text-[11px] text-slate-400 capitalize">{e.category} · {fmtAgo(e.ts)}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function MessagesList({ rows }) {
  return (
    <Card>
      <div className="space-y-2">
        {rows.slice(0, 30).map((m) => (
          <div key={m.id} className="border-b border-slate-100 pb-2 text-sm last:border-0">
            <p className="text-xs text-slate-500">{m.sender?.full_name} → {m.recipient?.full_name} · {fmtAgo(m.ts)}</p>
            <p>{m.body}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function CoursesGrid({ courses, completions }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {courses.map((c) => {
        const cs = (completions || []).filter((x) => x.course_id === c.id);
        return (
          <Card key={c.id}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{c.code}</p>
            <h3 className="font-display text-base font-semibold mt-1">{c.title}</h3>
            <p className="text-xs text-slate-500 capitalize mt-1">{c.category} · {c.duration_minutes} min</p>
            <p className="text-xs mt-2 text-emerald-700 font-bold">{cs.length} completion{cs.length === 1 ? "" : "s"}</p>
          </Card>
        );
      })}
    </div>
  );
}

function ReferralsTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">Patient</th>
            <th className="text-left px-5 py-3">From</th>
            <th className="text-left px-5 py-3">To</th>
            <th className="text-left px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-slate-100">
              <td className="px-5 py-3 font-medium">{r.patient?.first_name} {r.patient?.last_name}</td>
              <td className="px-5 py-3 text-slate-600">{r.from_provider}</td>
              <td className="px-5 py-3">{r.to_specialty}</td>
              <td className="px-5 py-3"><StatusChip status={r.status === "open" ? "scheduled" : r.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function AssetsTable({ rows }) {
  return (
    <Card className="!p-0">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="text-left px-5 py-3">Tag</th>
            <th className="text-left px-5 py-3">Name</th>
            <th className="text-left px-5 py-3">Location</th>
            <th className="text-left px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} className="border-t border-slate-100">
              <td className="px-5 py-3 font-mono text-xs">{a.tag}</td>
              <td className="px-5 py-3 font-medium">{a.name}</td>
              <td className="px-5 py-3 text-slate-600">{a.location}</td>
              <td className="px-5 py-3"><StatusChip status={a.status === "operational" ? "active" : a.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function VitalsView({ groups }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {groups.map(({ patient, vitals }) => {
        const latest = vitals[0];
        return (
          <Card key={patient.id}>
            <div className="flex justify-between mb-3">
              <Link to={`/patients/${patient.id}`} className="font-medium hover:underline">
                {patient.first_name} {patient.last_name}
              </Link>
              <span className="text-xs text-slate-500">{patient.ward || "Outpatient"}</span>
            </div>
            {latest ? (
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div><p className="text-[10px] text-slate-400">HR</p><p className="font-bold">{latest.heart_rate}</p></div>
                <div><p className="text-[10px] text-slate-400">BP</p><p className="font-bold">{latest.systolic}/{latest.diastolic}</p></div>
                <div><p className="text-[10px] text-slate-400">SpO₂</p><p className="font-bold">{latest.spo2}%</p></div>
                <div><p className="text-[10px] text-slate-400">Temp</p><p className="font-bold">{latest.temp_c}°C</p></div>
                <div><p className="text-[10px] text-slate-400">RR</p><p className="font-bold">{latest.resp_rate}</p></div>
              </div>
            ) : <p className="text-sm text-slate-400">No vitals.</p>}
          </Card>
        );
      })}
    </div>
  );
}

function SpecialtyView({ focus, patients, appts }) {
  return (
    <>
      <Card className="mb-5">
        <h3 className="font-display text-lg font-semibold">{focus} Service</h3>
        <p className="text-sm text-slate-500 mt-1">Live roster, schedule, and KPI snapshot driven by hospital-wide data feeds.</p>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="!p-0">
          <div className="p-4 border-b border-slate-100"><h4 className="font-semibold">Active Patients</h4></div>
          <table className="w-full text-sm">
            <tbody>
              {patients.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-5 py-2 font-medium">
                    <Link to={`/patients/${p.id}`} className="hover:underline">{p.first_name} {p.last_name}</Link>
                  </td>
                  <td className="px-5 py-2"><StatusChip status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="!p-0">
          <div className="p-4 border-b border-slate-100"><h4 className="font-semibold">Upcoming Schedule</h4></div>
          <table className="w-full text-sm">
            <tbody>
              {appts.map((a) => (
                <tr key={a.id} className="border-t border-slate-100">
                  <td className="px-5 py-2 text-slate-500">{fmtDate(a.scheduled_at)}</td>
                  <td className="px-5 py-2 font-medium">{a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : "—"}</td>
                  <td className="px-5 py-2 text-slate-600">{a.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}

function SummaryView({ dash, billing }) {
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
        {dash.kpis.map((k) => (
          <Card key={k.label}>
            <p className="text-xs text-slate-500">{k.label}</p>
            <p className="font-display text-2xl font-semibold mt-1">{k.value}</p>
            {k.delta && <p className="text-xs text-slate-500 mt-2">{k.delta}</p>}
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-5">
        {[
          ["Revenue Today", fmtMoney(billing.revenue_today)],
          ["Pending", fmtMoney(billing.pending_payments)],
          ["Collected", fmtMoney(billing.total_collected)],
          ["Open Claims", billing.open_claims],
        ].map(([l, v]) => (
          <Card key={l}>
            <p className="text-xs text-slate-500">{l}</p>
            <p className="font-display text-xl font-semibold mt-1">{v}</p>
          </Card>
        ))}
      </div>
      <Card>
        <h3 className="font-display text-lg font-semibold mb-3">Live Activity</h3>
        <div className="space-y-2">
          {dash.activity.slice(0, 6).map((e) => (
            <div key={e.id} className="text-sm border-b border-slate-100 pb-2 last:border-0">
              <p className="font-medium">{e.title}</p>
              <p className="text-slate-500 text-xs">{e.body} · {fmtAgo(e.ts)}</p>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
