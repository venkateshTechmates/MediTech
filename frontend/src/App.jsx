import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import { ProtectedRoute } from "./auth";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Patients from "./pages/Patients";
import PatientDetail from "./pages/PatientDetail";
import AdmitPatient from "./pages/AdmitPatient";
import Appointments from "./pages/Appointments";
import NewAppointment from "./pages/NewAppointment";
import Billing from "./pages/Billing";
import Invoices from "./pages/Invoices";
import InvoiceDetail from "./pages/InvoiceDetail";
import NewInvoice from "./pages/NewInvoice";
import Beds from "./pages/Beds";
import ER from "./pages/ER";
import Pharmacy from "./pages/Pharmacy";
import Lab from "./pages/Lab";
import Prescriptions from "./pages/Prescriptions";
import Surgeries from "./pages/Surgeries";
import Transport from "./pages/Transport";
import BloodBank from "./pages/BloodBank";
import Staff from "./pages/Staff";
import Messages from "./pages/Messages";
import Claims from "./pages/Claims";
import Assets from "./pages/Assets";
import Training from "./pages/Training";
import Referrals from "./pages/Referrals";
import OperationsHub from "./pages/OperationsHub";
import ModuleCatalog from "./pages/ModuleCatalog";
import ModuleShell from "./pages/ModuleShell";
import Settings from "./pages/Settings";
import AuditLog from "./pages/AuditLog";
import Orders from "./pages/Orders";
import Calendar from "./pages/Calendar";

function AppShell() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/operations" element={<OperationsHub />} />

        {/* Patients */}
        <Route path="/patients" element={<Patients />} />
        <Route path="/patients/new" element={<AdmitPatient />} />
        <Route path="/patients/:id" element={<PatientDetail />} />

        {/* Schedule */}
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/appointments/new" element={<NewAppointment />} />

        {/* Inpatient */}
        <Route path="/beds" element={<Beds />} />
        <Route path="/er" element={<ER />} />
        <Route path="/surgeries" element={<Surgeries />} />
        <Route path="/transport" element={<Transport />} />

        {/* Diagnostics & Rx */}
        <Route path="/lab" element={<Lab />} />
        <Route path="/pharmacy" element={<Pharmacy />} />
        <Route path="/prescriptions" element={<Prescriptions />} />
        <Route path="/blood-bank" element={<BloodBank />} />

        {/* Finance */}
        <Route path="/billing" element={<Billing />} />
        <Route path="/billing/invoices" element={<Invoices />} />
        <Route path="/billing/invoices/new" element={<NewInvoice />} />
        <Route path="/billing/invoices/:id" element={<InvoiceDetail />} />
        <Route path="/claims" element={<Claims />} />

        {/* Workforce */}
        <Route path="/staff" element={<Staff />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/training" element={<Training />} />

        {/* Resources */}
        <Route path="/assets" element={<Assets />} />
        <Route path="/referrals" element={<Referrals />} />
        <Route path="/specialties" element={<ModuleCatalog />} />
        <Route path="/modules" element={<ModuleCatalog />} />

        {/* CPOE */}
        <Route path="/orders" element={<Orders />} />

        {/* Compliance */}
        <Route path="/audit" element={<AuditLog />} />

        {/* Account */}
        <Route path="/settings" element={<Settings />} />

        {/* Generic shell for any of the 180+ mock slugs */}
        <Route path="/m/:slug" element={<ModuleShell />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
