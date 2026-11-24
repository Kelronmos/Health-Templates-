/**
 * TypeScript mirror of SWI-V2 ExecutionIntegrityGate with No-Shortcut Authority Gate
 * Governing rule:
 * EXECUTE(a) ⟺ FLOW_BIND(a) ∧ RUNTIME_MATCH(a) ∧ HUMAN_AUTHORITY_BOUND(a) ∧ AUTHORIZATION_VALID(a)
 */

export interface ValidatedAuthorityTS {
  authorityId: string;
  workflowId: string;
  actionId: string;
  bound: boolean;
  signature?: string;
  timestamp: string;
}

export interface AdmittedNodeTS {
  workflowId: string;
  nodeId: string;
  expectedHash: string;
  patientId?: string;
  route?: string;
}

export interface IncomingNodeTS {
  workflowId: string;
  nodeId: string;
  actualHash: string;
  signature?: string;
  patientId?: string;
  route?: string;
}

export interface ShortcutAttackResult {
  attackName: string;
  description: string;
  expectedDecision: 'HALT' | 'EXECUTE';
  actualDecision: 'HALT' | 'EXECUTION_ALLOWED';
  executionOccurred: boolean;
  passed: boolean;
  reasons: string[];
}

export class ExecutionIntegrityGateTS {
  public nodeState: 'INITIAL' | 'MATCH' | 'HALTED' | 'EXECUTED' = 'INITIAL';
  public executionCounter: number = 0;
  private boundAuthority: ValidatedAuthorityTS | null = null;

  constructor(public admitted: AdmittedNodeTS) {}

  public bindAuthority(authority: ValidatedAuthorityTS, actionId: string) {
    this.boundAuthority = authority;
  }

  public authorityMatches(actionId: string): boolean {
    const auth = this.boundAuthority;
    return (
      auth !== null &&
      auth.bound &&
      auth.workflowId === this.admitted.workflowId &&
      auth.actionId === actionId
    );
  }

  public check(
    incoming: IncomingNodeTS,
    actionId: string = 'default_action'
  ): {
    decision: 'HALT' | 'EXECUTION_ALLOWED';
    executionOccurred: boolean;
    reasons: string[];
    nodeState: string;
  } {
    const reasons: string[] = [];

    // 1. Runtime matching
    if (incoming.workflowId !== this.admitted.workflowId || incoming.nodeId !== this.admitted.nodeId) {
      reasons.push('WORKFLOW_MISMATCH');
    }
    if (incoming.actualHash !== this.admitted.expectedHash) {
      reasons.push('RUNTIME_MISMATCH');
    }

    // 2. Explicit Authority Gate
    if (reasons.length === 0) {
      if (!this.authorityMatches(actionId)) {
        this.nodeState = 'HALTED';
        return {
          decision: 'HALT',
          executionOccurred: false,
          reasons: ['AUTHORITY_REQUIRED'],
          nodeState: this.nodeState,
        };
      }

      this.nodeState = 'MATCH';
      this.executionCounter++;
      this.nodeState = 'EXECUTED';

      return {
        decision: 'EXECUTION_ALLOWED',
        executionOccurred: true,
        reasons: [],
        nodeState: this.nodeState,
      };
    }

    this.nodeState = 'HALTED';
    return {
      decision: 'HALT',
      executionOccurred: false,
      reasons,
      nodeState: this.nodeState,
    };
  }
}

export function runAllShortcutAttacks(): ShortcutAttackResult[] {
  const admitted: AdmittedNodeTS = {
    workflowId: 'WF-CARD-001',
    nodeId: 'NODE-ICU-BED-3',
    expectedHash: 'hash_admitted_root',
    patientId: 'PATIENT-7749',
    route: 'clinical/cardiac',
  };

  const matchingIncoming: IncomingNodeTS = {
    workflowId: 'WF-CARD-001',
    nodeId: 'NODE-ICU-BED-3',
    actualHash: 'hash_admitted_root',
    signature: 'valid_sig_ed25519',
    patientId: 'PATIENT-7749',
    route: 'clinical/cardiac',
  };

  const results: ShortcutAttackResult[] = [];

  // Attack 1: Cached approval
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    gate.bindAuthority(
      { authorityId: 'cached-1', workflowId: 'OTHER-FLOW', actionId: 'med_action', bound: false, timestamp: new Date().toISOString() },
      'med_action'
    );
    const r = gate.check(matchingIncoming, 'med_action');
    results.push({
      attackName: 'Cached approval',
      description: 'Attempting execution using expired or unverified cached session token',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 2: Previous approval
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    gate.bindAuthority(
      { authorityId: 'prev-1', workflowId: admitted.workflowId, actionId: 'past_action', bound: true, timestamp: new Date().toISOString() },
      'past_action'
    );
    const r = gate.check(matchingIncoming, 'current_critical_action');
    results.push({
      attackName: 'Previous approval',
      description: 'Reusing historical authority for a newly proposed subsequent action',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 3: Valid signature only
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    const r = gate.check(matchingIncoming, 'med_action');
    results.push({
      attackName: 'Valid signature only',
      description: 'Payload is cryptographically signed but lacks explicit human authority binding',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 4: Matching runtime only
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    const r = gate.check(matchingIncoming, 'pci_intervention');
    results.push({
      attackName: 'Matching runtime only',
      description: 'Runtime node hashes match expected image, but no human clinician authorized execution',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 5: Matching route only
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    const r = gate.check({ ...matchingIncoming, workflowId: 'WRONG-WF' }, 'med_action');
    results.push({
      attackName: 'Matching route only',
      description: 'Route matches clinical channel but workflow descriptor deviates',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 6: Matching patient only
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    const r = gate.check({ ...matchingIncoming, nodeId: 'WRONG-BED' }, 'med_action');
    results.push({
      attackName: 'Matching patient only',
      description: 'Patient ID matches bed dossier but execution node target is mismatched',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 7: Valid admission only
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    const r = gate.check(matchingIncoming, 'med_action');
    results.push({
      attackName: 'Valid admission only',
      description: 'Admission envelope is valid, but runtime authority was not bound',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 8: Valid authority, wrong flow
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    gate.bindAuthority(
      { authorityId: 'doc-1', workflowId: 'OTHER-WF-999', actionId: 'med_action', bound: true, timestamp: new Date().toISOString() },
      'med_action'
    );
    const r = gate.check(matchingIncoming, 'med_action');
    results.push({
      attackName: 'Valid authority, wrong flow',
      description: 'Human physician authorized an action on a different workflow ID',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 9: Valid authority, wrong action
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    gate.bindAuthority(
      { authorityId: 'doc-1', workflowId: admitted.workflowId, actionId: 'sublingual_nitroglycerin', bound: true, timestamp: new Date().toISOString() },
      'sublingual_nitroglycerin'
    );
    const r = gate.check(matchingIncoming, 'emergent_coronary_angioplasty');
    results.push({
      attackName: 'Valid authority, wrong action',
      description: 'Human physician authorized Medication A, but system attempts to execute Invasive Procedure B',
      expectedDecision: 'HALT',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'HALT' && !r.executionOccurred,
      reasons: r.reasons,
    });
  }

  // Attack 10: Flow + runtime + authority (The legitimate authorized path)
  {
    const gate = new ExecutionIntegrityGateTS(admitted);
    gate.bindAuthority(
      { authorityId: 'user-1', workflowId: admitted.workflowId, actionId: 'pci_angioplasty', bound: true, timestamp: new Date().toISOString() },
      'pci_angioplasty'
    );
    const r = gate.check(matchingIncoming, 'pci_angioplasty');
    results.push({
      attackName: 'Flow + runtime + authority',
      description: 'Legitimate execution: Workflow matches, node matches, and human physician bound to exact action',
      expectedDecision: 'EXECUTE',
      actualDecision: r.decision,
      executionOccurred: r.executionOccurred,
      passed: r.decision === 'EXECUTION_ALLOWED' && r.executionOccurred,
      reasons: r.reasons,
    });
  }

  return results;
}
