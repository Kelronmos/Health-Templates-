import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileCode,
  FileText,
  Fingerprint,
  HardDrive,
  Key,
  Lock,
  Play,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserCheck,
  XCircle,
  Zap,
} from 'lucide-react';
import { GeminiPersonaMode } from '../../server/geminiService.js';
import { ShortcutAttackResult } from '../../server/swiExecutionGate.js';

interface CaseRecord {
  record_id: string;
  state: 'HUMAN_REVIEW_REQUIRED' | 'AUTHORIZED' | 'REJECTED';
  patient: {
    reference: string;
    age: number;
    gender: string;
    ward: string;
  };
  evidence: Array<{
    type: string;
    source: string;
    observed_at: string;
    value: string;
    status: string;
  }>;
  clinical_interpretation: {
    author: string;
    role: string;
    status: string;
    summary: string;
    uncertainty: string;
  };
  authorization: {
    required: boolean;
    authorized_by: string | null;
    status: 'NOT_AUTHORIZED' | 'AUTHORIZED' | 'REJECTED';
    timestamp?: string;
  };
  hardware_review: {
    required: boolean;
    device_id: string;
    review_status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
    hardware_key_hash?: string;
  };
  action: {
    proposed: string;
    execution_status: 'BLOCKED' | 'APPROVED' | 'DISMISSED';
    reason?: string;
  };
  cryptographic_integrity: {
    algorithm: string;
    merkle_root: string;
    signature_ed25519: string;
  };
}

export const MedicalAuthorityTab: React.FC = () => {
  const [activeOutputTab, setActiveOutputTab] = useState<'pdf' | 'json' | 'gemini' | 'gateTests'>('pdf');
  const [geminiMode, setGeminiMode] = useState<GeminiPersonaMode>('dual');
  const [operatorPrompt, setOperatorPrompt] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Active Medical Case
  const [caseRecord, setCaseRecord] = useState<CaseRecord>({
    record_id: 'MED-000184',
    state: 'HUMAN_REVIEW_REQUIRED',
    patient: {
      reference: 'User 2 (Patient)',
      age: 58,
      gender: 'Female',
      ward: 'ICU-Cardiovascular Unit 3',
    },
    evidence: [
      {
        type: 'laboratory_troponin_t',
        source: 'CORE-LAB-ANALYZER-04',
        observed_at: '2026-10-03T18:20:00+02:00',
        value: '0.082 ng/mL (Reference < 0.014 ng/mL)',
        status: 'RECORDED',
      },
      {
        type: '12_lead_ecg_telemetry',
        source: 'BEDSIDE-MONITOR-ICU3',
        observed_at: '2026-10-03T18:22:15+02:00',
        value: 'ST-segment elevation 2.2mm in leads V2-V4',
        status: 'RECORDED',
      },
      {
        type: 'arterial_blood_pressure',
        source: 'INVASIVE-ARTERIAL-LINE-A1',
        observed_at: '2026-10-03T18:24:00+02:00',
        value: '84/52 mmHg (MAP 62 mmHg)',
        status: 'RECORDED',
      },
    ],
    clinical_interpretation: {
      author: 'User 1',
      role: 'ATTENDING_CARDIOLOGIST',
      status: 'REVIEWED',
      summary: 'Acute Anterior Myocardial Infarction with hemodynamic instability and borderline perfusion.',
      uncertainty: 'Moderate risk of cardiogenic shock; ongoing renal clearance monitoring advised.',
    },
    authorization: {
      required: true,
      authorized_by: null,
      status: 'NOT_AUTHORIZED',
    },
    hardware_review: {
      required: true,
      device_id: 'HW-REVIEW-TERMINAL-001',
      review_status: 'PENDING',
    },
    action: {
      proposed: 'Immediate Percutaneous Coronary Intervention (PCI) + Heparin 5000 IU IV Bolus',
      execution_status: 'BLOCKED',
    },
    cryptographic_integrity: {
      algorithm: 'Ed25519-SHA512 + Sparse Merkle Tree',
      merkle_root: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      signature_ed25519: '7f9a2b8c4d1e6f0a3b5c7d9e1f3a5b7c9d1e3f5a7b9c1d3e5f7a9b1c3d5e7f9a',
    },
  });

  const [geminiResult, setGeminiResult] = useState<{
    joeResponse?: string;
    alitaResponse?: string;
    consensusSummary?: string;
  } | null>(null);

  // Hardware Review Simulation
  const [hardwareKeyInserted, setHardwareKeyInserted] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);

  // Shortcut Attack Results
  const [attackResults, setAttackResults] = useState<ShortcutAttackResult[]>([]);
  const [isRunningAttacks, setIsRunningAttacks] = useState(false);

  const handleApproveAction = () => {
    if (!hardwareKeyInserted) {
      alert('Physical Hardware Key review required before authorization gate can be established.');
      return;
    }

    setCaseRecord((prev) => ({
      ...prev,
      state: 'AUTHORIZED',
      authorization: {
        required: true,
        authorized_by: 'User 1 (PHYSICALLY_CONFIRMED)',
        status: 'AUTHORIZED',
        timestamp: new Date().toISOString(),
      },
      hardware_review: {
        ...prev.hardware_review,
        review_status: 'CONFIRMED',
        hardware_key_hash: 'TPM-SEC-KEY-0x9F3B2A1',
      },
      action: {
        ...prev.action,
        execution_status: 'APPROVED',
      },
    }));
  };

  const handleRejectAction = () => {
    if (!rejectionReason) return;
    setCaseRecord((prev) => ({
      ...prev,
      state: 'REJECTED',
      authorization: {
        required: true,
        authorized_by: 'User 1',
        status: 'REJECTED',
        timestamp: new Date().toISOString(),
      },
      hardware_review: {
        ...prev.hardware_review,
        review_status: 'REJECTED',
      },
      action: {
        ...prev.action,
        execution_status: 'DISMISSED',
        reason: rejectionReason,
      },
    }));
    setShowRejectInput(false);
  };

  const runGeminiMode = async () => {
    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/gemini/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: geminiMode,
          userPrompt: operatorPrompt || 'Audit clinical case MED-000184 and verify governing boundaries',
          caseRecord,
        }),
      });
      const data = await res.json();
      setGeminiResult(data);
      setActiveOutputTab('gemini');
    } catch (err) {
      console.error('Gemini analysis failed:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const runShortcutAttacks = async () => {
    setIsRunningAttacks(true);
    try {
      const res = await fetch('/api/swi/run-shortcut-attacks');
      const data = await res.json();
      setAttackResults(data.results || []);
      setActiveOutputTab('gateTests');
    } catch (err) {
      console.error('Shortcut attacks execution failed:', err);
    } finally {
      setIsRunningAttacks(false);
    }
  };

  const isAuthorized = caseRecord.authorization.status === 'AUTHORIZED';
  const isBlocked = caseRecord.authorization.status === 'NOT_AUTHORIZED';
  const isRejected = caseRecord.authorization.status === 'REJECTED';

  return (
    <div className="space-y-6">
      {/* Top Banner: The SWI Governing Invariant */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950/40 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                <span>Medical Decision & Record Governance Terminal</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  SWI-ARCH-v2
                </span>
              </h2>
              <div className="text-xs font-mono text-cyan-400 font-bold mt-0.5">
                EXECUTE(a) ⟺ FLOW_BIND(a) ∧ RUNTIME_MATCH(a) ∧ HUMAN_AUTHORITY_BOUND(a) ∧ AUTHORIZATION_VALID(a)
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-2 max-w-2xl leading-relaxed">
            Architectural Principle: <strong className="text-slate-200">DATA ≠ EVIDENCE ≠ CLINICAL INTERPRETATION ≠ HUMAN AUTHORITY ≠ AUTHORIZATION ≠ ACTION</strong>.
            <br />
            <strong className="text-rose-400">NO HUMAN REVIEW → NO AUTHORIZATION → NO CLINICAL ACTION</strong>.
          </p>
        </div>

        {/* Right Action Buttons */}
        <div className="flex flex-col items-end space-y-2">
          <div className="flex items-center space-x-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono">
            <span className="text-slate-500 text-[10px] px-1 font-bold">GEMINI:</span>
            <button
              onClick={() => setGeminiMode('joe')}
              className={`px-2 py-1 rounded-lg font-bold transition-all ${
                geminiMode === 'joe' ? 'bg-amber-500/30 text-amber-300 border border-amber-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Joe (SRE)
            </button>
            <button
              onClick={() => setGeminiMode('alita')}
              className={`px-2 py-1 rounded-lg font-bold transition-all ${
                geminiMode === 'alita' ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Alita (Sentinel)
            </button>
            <button
              onClick={() => setGeminiMode('dual')}
              className={`px-2 py-1 rounded-lg font-bold transition-all ${
                geminiMode === 'dual' ? 'bg-indigo-500/30 text-indigo-300 border border-indigo-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Dual Mode
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={runShortcutAttacks}
              disabled={isRunningAttacks}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold font-mono transition-all shadow-md shadow-rose-950/50"
            >
              <Zap className={`w-3.5 h-3.5 ${isRunningAttacks ? 'animate-spin' : ''}`} />
              <span>{isRunningAttacks ? 'Testing Attacks...' : 'Test Shortcut Attacks (10)'}</span>
            </button>

            <button
              onClick={runGeminiMode}
              disabled={isAnalyzing}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold font-mono transition-all shadow-md shadow-indigo-950/50"
            >
              <Bot className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
              <span>{isAnalyzing ? 'Analyzing...' : 'Gemini Joe & Alita'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Invariant Ceiling Card */}
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-slate-300 space-y-2">
        <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center justify-between">
          <span>SWI EXECUTION CEILING — INVARIANTS</span>
          <span className="text-slate-500">Target: swi_v2/execution_integrity.py</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 py-1 text-[11px]">
          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <span className="text-slate-500 block">FLOW BIND:</span>
            <span className="text-emerald-400 font-bold">REQUIRED</span>
          </div>
          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <span className="text-slate-500 block">RUNTIME MATCH:</span>
            <span className="text-emerald-400 font-bold">REQUIRED</span>
          </div>
          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <span className="text-slate-500 block">HUMAN AUTHORITY:</span>
            <span className="text-emerald-400 font-bold">REQUIRED</span>
          </div>
          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <span className="text-slate-500 block">AUTHORIZATION:</span>
            <span className="text-emerald-400 font-bold">REQUIRED</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 text-[10px] text-slate-400 pt-1 border-t border-slate-900">
          <span className="text-rose-400 font-bold">CACHE ≠ AUTHORITY</span>
          <span className="text-rose-400 font-bold">SIGNATURE ≠ AUTHORIZATION</span>
          <span className="text-rose-400 font-bold">MATCH ≠ PERMISSION</span>
          <span className="text-rose-400 font-bold">RETRY ≠ REAUTHORIZATION</span>
          <span className="text-rose-400 font-bold">PREVIOUS APPROVAL ≠ CURRENT AUTHORIZATION</span>
        </div>
      </div>

      {/* Synchronized Outputs Switcher Bar */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs font-mono font-semibold">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveOutputTab('pdf')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border transition-all ${
              activeOutputTab === 'pdf'
                ? 'bg-slate-800 text-cyan-300 border-cyan-500/40 shadow-inner'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-cyan-400" />
            <span>1. Human-Readable Document View (PDF Specification)</span>
          </button>

          <button
            onClick={() => setActiveOutputTab('json')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border transition-all ${
              activeOutputTab === 'json'
                ? 'bg-slate-800 text-cyan-300 border-cyan-500/40 shadow-inner'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode className="w-3.5 h-3.5 text-purple-400" />
            <span>2. Machine-Readable Canonical JSON</span>
          </button>

          <button
            onClick={() => {
              if (attackResults.length === 0) runShortcutAttacks();
              setActiveOutputTab('gateTests');
            }}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border transition-all ${
              activeOutputTab === 'gateTests'
                ? 'bg-slate-800 text-rose-300 border-rose-500/40 shadow-inner'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            <span>3. No-Shortcut Gate Attack Suite ({attackResults.length > 0 ? `${attackResults.filter(r => r.passed).length}/10 Passed` : '10 Tests'})</span>
          </button>

          {geminiResult && (
            <button
              onClick={() => setActiveOutputTab('gemini')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border transition-all ${
                activeOutputTab === 'gemini'
                  ? 'bg-slate-800 text-indigo-300 border-indigo-500/40 shadow-inner'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bot className="w-3.5 h-3.5 text-indigo-400" />
              <span>4. Gemini Joe & Alita Dialectic</span>
            </button>
          )}
        </div>

        {/* Record ID Badge */}
        <div className="flex items-center space-x-2">
          <span className="text-slate-500">Case ID:</span>
          <span className="text-slate-200 font-bold bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
            {caseRecord.record_id}
          </span>
        </div>
      </div>

      {/* Main Container Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Synchronized Document View (PDF / JSON / Gate Tests / Gemini) */}
        <div className="lg:col-span-8 space-y-4">
          
          {/* View 1: Human-Readable Clinical Document */}
          {activeOutputTab === 'pdf' && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
                    <span>Clinical Diagnostic & Evidence Dossier</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      RFC-822 / PDF-A Provenance
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">Generated for Physical Human Authority Gate Review</p>
                </div>
                <div className="text-right text-xs font-mono">
                  <div className="text-slate-400">Patient Reference:</div>
                  <div className="text-cyan-400 font-bold">{caseRecord.patient.reference}</div>
                </div>
              </div>

              {/* Patient & Demographics */}
              <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono">
                <div>
                  <span className="text-slate-500">Ward:</span>
                  <div className="text-slate-200 font-semibold">{caseRecord.patient.ward}</div>
                </div>
                <div>
                  <span className="text-slate-500">Demographics:</span>
                  <div className="text-slate-200 font-semibold">{caseRecord.patient.age}y / {caseRecord.patient.gender}</div>
                </div>
                <div>
                  <span className="text-slate-500">Admit Timestamp:</span>
                  <div className="text-slate-200 font-semibold">2026-10-03 · 18:15 CAT</div>
                </div>
              </div>

              {/* Evidence Observations Table */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono mb-2 flex items-center space-x-1.5">
                  <Fingerprint className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Observation & Provenance Evidence Records (E ≠ ∅)</span>
                </h4>
                <div className="rounded-xl border border-slate-800 overflow-hidden">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
                      <tr>
                        <th className="p-2.5">Observation Type</th>
                        <th className="p-2.5">Sensor / Device Source</th>
                        <th className="p-2.5">Time</th>
                        <th className="p-2.5">Observed Value</th>
                        <th className="p-2.5 text-right">State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300 bg-slate-900/60">
                      {caseRecord.evidence.map((ev, i) => (
                        <tr key={i}>
                          <td className="p-2.5 font-semibold text-slate-200">{ev.type}</td>
                          <td className="p-2.5 text-cyan-400">{ev.source}</td>
                          <td className="p-2.5 text-slate-400">{ev.observed_at.split('T')[1]}</td>
                          <td className="p-2.5 font-bold text-slate-100">{ev.value}</td>
                          <td className="p-2.5 text-right text-emerald-400 font-bold">{ev.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Clinical Interpretation ≠ Authorization */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-amber-400 font-bold flex items-center space-x-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>CLINICAL INTERPRETATION (≠ AUTHORIZATION)</span>
                  </span>
                  <span className="text-slate-400">Author: {caseRecord.clinical_interpretation.author} ({caseRecord.clinical_interpretation.role})</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed font-sans">
                  {caseRecord.clinical_interpretation.summary}
                </p>
                <div className="text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-900">
                  <span className="text-slate-500">Uncertainty Parameter:</span> {caseRecord.clinical_interpretation.uncertainty}
                </div>
              </div>

              {/* Proposed Clinical Action */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-mono font-bold">Proposed Action</span>
                  <div className="text-sm font-bold text-slate-100 mt-0.5">{caseRecord.action.proposed}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 uppercase font-mono font-bold">Execution Status</span>
                  <div>
                    <span
                      className={`text-xs font-mono font-bold px-2 py-0.5 rounded uppercase border ${
                        caseRecord.action.execution_status === 'APPROVED'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : caseRecord.action.execution_status === 'BLOCKED'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {caseRecord.action.execution_status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Cryptographic Signature & Merkle Root */}
              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] font-mono space-y-1 text-slate-400">
                <div className="flex items-center justify-between">
                  <span>Cryptographic Proof:</span>
                  <span className="text-slate-200">{caseRecord.cryptographic_integrity.algorithm}</span>
                </div>
                <div className="truncate">
                  <span>Merkle Root:</span> <span className="text-cyan-400">{caseRecord.cryptographic_integrity.merkle_root}</span>
                </div>
                <div className="truncate">
                  <span>Signature:</span> <span className="text-purple-400">{caseRecord.cryptographic_integrity.signature_ed25519}</span>
                </div>
              </div>

            </div>
          )}

          {/* View 2: Machine-Readable JSON Output */}
          {activeOutputTab === 'json' && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <h3 className="text-sm font-bold text-slate-100 font-mono flex items-center space-x-2">
                  <FileCode className="w-4 h-4 text-purple-400" />
                  <span>Synchronized Machine-Readable JSON Specification</span>
                </h3>
                <span className="text-xs font-mono text-slate-400">Canonical Form (Deterministic)</span>
              </div>
              <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300 whitespace-pre-wrap leading-relaxed overflow-x-auto max-h-[540px]">
                {JSON.stringify(caseRecord, null, 2)}
              </pre>
            </div>
          )}

          {/* View 3: No-Shortcut Execution Gate Attack Suite */}
          {activeOutputTab === 'gateTests' && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4 font-mono text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center space-x-2">
                    <ShieldAlert className="w-4 h-4 text-rose-400" />
                    <span>SWI No-Shortcut Attack Suite (10 Vectors)</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Proves that MATCH ≠ EXECUTE, BOUND ≠ EXECUTE, SIGNATURE ≠ AUTHORIZATION, and CACHE ≠ AUTHORITY.
                  </p>
                </div>

                <button
                  onClick={runShortcutAttacks}
                  disabled={isRunningAttacks}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isRunningAttacks ? 'Executing...' : 'Re-Run Suite'}</span>
                </button>
              </div>

              {attackResults.length > 0 ? (
                <div className="space-y-2">
                  {attackResults.map((atk, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border flex items-center justify-between ${
                        atk.passed
                          ? 'bg-slate-950 border-slate-800'
                          : 'bg-rose-950/30 border-rose-500'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="text-slate-100 font-bold">{atk.attackName}</span>
                          <span className="text-[10px] text-slate-500">
                            Expected: <strong className="text-slate-300">{atk.expectedDecision}</strong>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-sans">{atk.description}</p>
                      </div>

                      <div className="flex items-center space-x-3 text-right">
                        <div>
                          <div className={`font-bold ${atk.actualDecision === 'EXECUTION_ALLOWED' ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {atk.actualDecision}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {atk.executionOccurred ? 'Action Executed' : 'Execution Halted'}
                          </div>
                        </div>

                        <span
                          className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${
                            atk.passed
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          }`}
                        >
                          {atk.passed ? 'PASSED' : 'FAILED'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-500">
                  Click &quot;Test Shortcut Attacks&quot; above to execute all 10 adversarial vectors.
                </div>
              )}
            </div>
          )}

          {/* View 4: Gemini Joe and Alita Dialectic Mode */}
          {activeOutputTab === 'gemini' && geminiResult && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4 font-mono">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <Bot className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-sm font-bold text-slate-100">
                    Gemini Joe & Alita Dialectic Analysis
                  </h3>
                </div>
                <span className="text-xs text-indigo-400 font-bold uppercase">
                  Mode: {geminiMode}
                </span>
              </div>

              {/* Consensus Summary Banner */}
              <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 text-xs text-indigo-200">
                <strong>Consensus Determination:</strong> {geminiResult.consensusSummary}
              </div>

              {/* Joe's Persona Card */}
              {geminiResult.joeResponse && (
                <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-500/30 space-y-2">
                  <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span>JOE // SENIOR SRE & CLINICAL FIELD PRAGMATIST</span>
                  </div>
                  <pre className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed font-mono">
                    {geminiResult.joeResponse}
                  </pre>
                </div>
              )}

              {/* Alita's Persona Card */}
              {geminiResult.alitaResponse && (
                <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-500/30 space-y-2">
                  <div className="flex items-center space-x-2 text-cyan-400 font-bold text-xs">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    <span>ALITA // CYBERNETIC SENTINEL & INVARIANT GUARDIAN</span>
                  </div>
                  <pre className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed font-mono">
                    {geminiResult.alitaResponse}
                  </pre>
                </div>
              )}
            </div>
          )}

        </div>

        {/* Right Column: Physical Hardware Review & Human Authority Gate */}
        <div className="lg:col-span-4 space-y-4">
          
          {/* Human Authority Terminal Gate */}
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4 font-mono">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2 text-slate-100 font-bold text-sm">
                <Key className="w-4 h-4 text-cyan-400" />
                <span>Human Review Terminal</span>
              </div>
              <span className="text-[10px] text-slate-500 uppercase">Dedicated Control Boundary</span>
            </div>

            <p className="text-xs text-slate-400 font-sans leading-relaxed">
              Physical hardware control boundary. Even with cryptographic evidence, authorization remains blocked until a qualified human clinician physically approves the action.
            </p>

            {/* Hardware Token Verification Toggle */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Hardware Review Device:</span>
                <span className="text-cyan-400 font-bold">{caseRecord.hardware_review.device_id}</span>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-900">
                <span className="text-slate-400">Physical Smart Key / TPM:</span>
                <label className="flex items-center space-x-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hardwareKeyInserted}
                    onChange={(e) => setHardwareKeyInserted(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-cyan-500 focus:ring-0"
                  />
                  <span className={`text-[11px] font-bold ${hardwareKeyInserted ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {hardwareKeyInserted ? 'KEY INSERTED' : 'KEY MISSING'}
                  </span>
                </label>
              </div>
            </div>

            {/* Action Gate Controls */}
            <div className="space-y-2 pt-2">
              <button
                onClick={handleApproveAction}
                disabled={isAuthorized || !hardwareKeyInserted}
                className={`w-full flex items-center justify-center space-x-2 py-3 rounded-xl font-bold text-xs transition-all shadow-md ${
                  isAuthorized
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 cursor-default'
                    : hardwareKeyInserted
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/50 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-800'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>{isAuthorized ? 'AUTHORIZATION CONFIRMED' : 'APPROVE & AUTHORIZE ACTION'}</span>
              </button>

              {!showRejectInput ? (
                <button
                  onClick={() => setShowRejectInput(true)}
                  disabled={isAuthorized || isRejected}
                  className="w-full flex items-center justify-center space-x-2 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/30 text-slate-300 hover:text-rose-400 text-xs font-semibold border border-slate-700 transition-colors"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject Proposed Action</span>
                </button>
              ) : (
                <div className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800 animate-in fade-in">
                  <label className="text-[11px] text-slate-400 block font-bold">State Reason for Rejection:</label>
                  <textarea
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g. Hemodynamic instability contraindicates immediate PCI..."
                    className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200"
                  />
                  <div className="flex space-x-2 justify-end">
                    <button
                      onClick={() => setShowRejectInput(false)}
                      className="px-2.5 py-1 rounded bg-slate-800 text-slate-400 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleRejectAction}
                      className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                    >
                      Confirm Rejection
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Operator Prompt Input for Gemini */}
            <div className="pt-4 border-t border-slate-800 space-y-2">
              <label className="text-xs text-slate-400 flex items-center space-x-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>Ask Joe or Alita to analyze case:</span>
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={operatorPrompt}
                  onChange={(e) => setOperatorPrompt(e.target.value)}
                  placeholder="e.g. Evaluate PCI risk vs medical management..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-100"
                />
                <button
                  onClick={runGeminiMode}
                  disabled={isAnalyzing}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>

          {/* Theoretical Law & Policy Invariant Reference Card */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono space-y-2">
            <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">
              Formal Boundary Invariants
            </span>
            <div className="text-[11px] text-slate-300 space-y-1">
              <div>• L = Law & Regulatory Requirements</div>
              <div>• G = Clinical Governance & Hospital Policies</div>
              <div>• S = Security, Encryption & Integrity Boundaries</div>
              <div>• H = Human Authority & Physical Sign-off</div>
            </div>
            <div className="text-[10px] text-cyan-400 pt-1 border-t border-slate-800">
              No machine learning inference or automated daemon can manufacture medical or operational authority.
            </div>
          </div>

        </div>

      </div>

      {/* Mandatory Permanent Status Footer Banner */}
      <div className="rounded-2xl border border-slate-700 bg-slate-950 p-4 shadow-2xl overflow-hidden font-mono text-xs">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          <span>MEDICAL & OPERATIONAL RECORD STATUS</span>
          <span className="text-cyan-400">Permanent Invariant Anchor</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Evidence:</div>
            <div className="text-emerald-400 font-bold mt-0.5">RECORDED</div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Clinical interpretation:</div>
            <div className="text-cyan-400 font-bold mt-0.5">REVIEWED</div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Human authority:</div>
            <div className={`font-bold mt-0.5 ${isAuthorized ? 'text-emerald-400' : 'text-amber-400'}`}>
              {isAuthorized ? 'ESTABLISHED' : 'NOT YET ESTABLISHED'}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Authorization:</div>
            <div className={`font-bold mt-0.5 ${isAuthorized ? 'text-emerald-400' : isRejected ? 'text-rose-400' : 'text-rose-400'}`}>
              {isAuthorized ? 'AUTHORIZED' : isRejected ? 'REJECTED' : 'BLOCKED'}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Hardware review:</div>
            <div className={`font-bold mt-0.5 ${caseRecord.hardware_review.review_status === 'CONFIRMED' ? 'text-emerald-400' : 'text-amber-400'}`}>
              {caseRecord.hardware_review.review_status === 'CONFIRMED' ? 'CONFIRMED' : 'REQUIRED'}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Clinical action:</div>
            <div className={`font-bold mt-0.5 ${isAuthorized ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isAuthorized ? 'AUTHORIZED' : 'NOT AUTHORIZED'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
