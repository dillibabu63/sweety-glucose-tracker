import { useCallback, useEffect, useState } from 'react';
import { Calendar, UserPlus, Users } from 'lucide-react';
import { doctorApi } from '../api/client.js';
import { GlucoseChart } from '../components/GlucoseChart.jsx';
import { ReportCard } from '../components/ReportCard.jsx';
import { formatDateDisplay, getGlucoseTone, getTodayLocalDate } from '../constants.js';

export function DoctorPage() {
  const today = getTodayLocalDate();
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [selectedDate, setSelectedDate] = useState(today);
  const [reportData, setReportData] = useState(null);
  const [assignEmail, setAssignEmail] = useState('');
  const [assignMessage, setAssignMessage] = useState('');
  const [error, setError] = useState('');
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);

  const loadPatients = useCallback(async () => {
    setLoadingPatients(true);
    setError('');
    try {
      const res = await doctorApi.listPatients();
      setPatients(res.data);
      setSelectedPatientId((prev) => prev || res.data[0]?.id || null);
    } catch (err) {
      setError(err.message || 'Could not load assigned patients.');
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  useEffect(() => {
    if (!selectedPatientId) {
      setReportData(null);
      return;
    }

    let cancelled = false;
    setLoadingReport(true);
    setError('');
    doctorApi
      .getPatientReports(selectedPatientId, selectedDate)
      .then((data) => {
        if (!cancelled) setReportData(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load patient report.');
      })
      .finally(() => {
        if (!cancelled) setLoadingReport(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPatientId, selectedDate]);

  async function handleAssign(e) {
    e.preventDefault();
    if (!assignEmail.trim()) {
      setError('Please enter a patient email address.');
      return;
    }
    setError('');
    setAssignMessage('');
    try {
      const res = await doctorApi.assignPatient(assignEmail.trim());
      setAssignEmail('');
      setAssignMessage(`Assigned ${res.data.name} (${res.data.email}).`);
      await loadPatients();
      setSelectedPatientId(res.data.id);
    } catch (err) {
      setError(err.message || 'Could not assign patient.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Doctor portal</h1>
          <p className="mt-1 text-sm text-slate-500">
            View glucose reports and trends for patients assigned to you (read-only).
          </p>
        </div>

        <div className="relative flex items-center">
          <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
          <input
            type="date"
            aria-label="Select patient report date"
            max={today}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-800 shadow-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          />
        </div>
      </div>

      {assignMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {assignMessage}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-4">
        <aside className="space-y-4 lg:col-span-1">
          <form
            onSubmit={handleAssign}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <UserPlus className="h-4 w-4 text-teal-600" />
              Assign patient
            </h2>
            <input
              type="email"
              value={assignEmail}
              onChange={(e) => setAssignEmail(e.target.value)}
              placeholder="patient@example.com"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
            <button
              type="submit"
              className="mt-2.5 w-full rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
            >
              Add to my list
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="h-4 w-4 text-indigo-600" />
              Assigned patients
            </h2>

            {loadingPatients ? (
              <p className="text-xs text-slate-500">Loading patients...</p>
            ) : patients.length === 0 ? (
              <p className="text-xs text-slate-500">
                No patients assigned yet. Add a patient by email above.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {patients.map((patient) => (
                  <li key={patient.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedPatientId(patient.id)}
                      className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                        selectedPatientId === patient.id
                          ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-200'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-sm font-semibold">{patient.name}</p>
                      <p className="truncate text-xs text-slate-500">{patient.email}</p>
                      <p className="mt-1 text-[11px] font-medium text-slate-600">
                        {patient.todayCount}/4 readings today
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <div className="space-y-6 lg:col-span-3">
          {!selectedPatientId ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <p className="text-sm font-medium text-slate-700">Select a patient to view reports</p>
            </div>
          ) : loadingReport ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading patient reports...
            </div>
          ) : (
            reportData && (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
                    Viewing patient
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-slate-900">
                    {reportData.patient?.name}{' '}
                    <span className="text-sm font-normal text-slate-500">
                      ({reportData.patient?.email})
                    </span>
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <ReportCard title="Daily report" report={reportData.daily} accent="teal" />
                  <ReportCard
                    title="Month-to-date"
                    report={reportData.monthToDate}
                    accent="indigo"
                  />
                  <ReportCard title="Previous month" report={reportData.monthly} accent="slate" />
                </div>

                <GlucoseChart chart={reportData.chart} />

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="mb-3 text-base font-semibold text-slate-900">
                    Readings on {formatDateDisplay(selectedDate)}
                  </h2>
                  {reportData.daily.readings.length === 0 ? (
                    <p className="text-sm text-slate-500">No readings logged on this date.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {reportData.daily.readings.map((reading) => {
                        const tone = getGlucoseTone(reading.value);
                        return (
                          <li
                            key={reading.id}
                            className="flex items-center justify-between py-2.5 text-sm"
                          >
                            <span className="font-medium text-slate-800">{reading.slotLabel}</span>
                            <div className="flex items-center gap-3">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tone.badge}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                                {tone.label}
                              </span>
                              <span className="font-bold text-slate-900">
                                {reading.value} mg/dl
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
