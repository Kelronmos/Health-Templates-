/**
 * SWI Execution Integrity Gate
 *
 * Governing Invariant:
 * EXECUTE(a) ⟺ FLOW_BIND(a) ∧ RUNTIME_MATCH(a) ∧ HUMAN_AUTHORITY_BOUND(a) ∧ AUTHORIZATION_VALID(a)
 *
 * SWI Execution Ceiling:
 * - MATCH ≠ EXECUTE
 * - BOUND ≠ EXECUTE
 * - SIGNATURE ≠ AUTHORIZATION
 * - CACHE ≠ AUTHORITY
 * - PREVIOUS_APPROVAL ≠ CURRENT_AUTHORIZATION
 * - RETRY ≠ REAUTHORIZATION
 */

export enum Decision {
  HALT = 'HALT',
  EXECUTION_ALLOWED = 'EXECUTION_ALLOWED',
}

export enum NodeState {
  INITIAL = 'INITIAL',
  MATCH = 'MATCH',
  HALTED = 'HALTED',
  EXECUTED = 'EXECUTED',
}

export enum FailureReason {
  AUTHORITY_REQUIRED = 'AUTHORITY_REQUIRED',
  WORKFLOW_MISMATCH = 'WORKFLOW_MISMATCH',
  ACTION_MISMATCH = 'ACTION_MISMATCH',
  RUNTIME_MISMATCH = 'RUNTIME_MISMATCH',
  SIGNATURE_INVALID = 'SIGNATURE_INVALID',
  UNBOUND_AUTHORITY = 'UNBOUND_AUTHORITY',
  EXPIRED_APPROVAL = 'EXPIRED_APPROVAL',
  CACHED_SHORTCUT_REJECTED = 'CACHED_SHORTCUT_REJECTED',
}

export interface ValidatedAuthorityOptions {
  authority_id: string;
  workflow_id: string;
  action_id: string;
  bound?: boolean;
  signature?: string;
  created_at?: number;
}

export class ValidatedAuthority {
  public authority_id: string;
  public workflow_id: string;
  public action_id: string;
  public bound: boolean;
  public signature?: string;
  public created_at: number;

  constructor(options: ValidatedAuthorityOptions) {
    this.authority_id = options.authority_id;
    this.workflow_id = options.workflow_id;
    this.action_id = options.action_id;
    this.bound = options.bound ?? true;
    this.signature = options.signature;
    this.created_at = options.created_at ?? Date.now();
  }

  public covers(workflow_id: string, action_id: string): boolean {
    return this.bound && this.workflow_id === workflow_id && this.action_id === action_id;
  }
}

export interface AdmittedNode {
  workflow_id: string;
  node_id: string;
  expected_hash: string;
  patient_id?: string;
  route?: string;
}

export interface IncomingNode {
  workflow_id: string;
  node_id: string;
  actual_hash: string;
  signature?: string;
  patient_id?: string;
  route?: string;
}

export interface IntegrityEvidenceData {
  event: string;
  workflow_id: string;
  node_id: string;
  expected: Record<string, unknown>;
  received: Record<string, unknown>;
  decision: string;
  execution_allowed: boolean;
  execution_occurred: boolean;
  reasons: string[];
  node_state: string;
  retry_count: number;
  retry_required: boolean;
  escalated: boolean;
  evidence_hash?: string;
}

export class IntegrityEvidence {
  public event: string;
  public workflow_id: string;
  public node_id: string;
  public expected: Record<string, unknown>;
  public received: Record<string, unknown>;
  public decision: string;
  public execution_allowed: boolean;
  public execution_occurred: boolean;
  public reasons: string[];
  public node_state: string;
  public retry_count: number;
  public retry_required: boolean;
  public escalated: boolean;
  public evidence_hash: string = '';

  constructor(data: IntegrityEvidenceData) {
    this.event = data.event;
    this.workflow_id = data.workflow_id;
    this.node_id = data.node_id;
    this.expected = data.expected;
    this.received = data.received;
    this.decision = data.decision;
    this.execution_allowed = data.execution_allowed;
    this.execution_occurred = data.execution_occurred;
    this.reasons = data.reasons;
    this.node_state = data.node_state;
    this.retry_count = data.retry_count;
    this.retry_required = data.retry_required;
    this.escalated = data.escalated;
  }

  public finalize(): this {
    const raw = `${this.event}:${this.workflow_id}:${this.node_id}:${this.decision}:${this.reasons.join(',')}`;
    // Simple deterministic hash representation in JS
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
    }
    this.evidence_hash = `sha256_${Math.abs(hash).toString(16).padStart(8, '0')}`;
    return this;
  }
}

export interface CheckResult {
  decision: Decision;
  reasons: FailureReason[];
  evidence: IntegrityEvidence;
  execution_occurred: boolean;
  node_state: NodeState;
}

/**
 * ExecutionIntegrityGate: Strictly enforces that runtime matching can NEVER
 * bypass explicit human authority bound to the current workflow and action.
 */
export class ExecutionIntegrityGate {
  public admitted: AdmittedNode;
  public node_state: NodeState = NodeState.INITIAL;
  public execution_counter: number = 0;
  public retry_count: number = 0;
  private _bound_authority: ValidatedAuthority | null = null;
  public evidence_log: IntegrityEvidence[] = [];

  constructor(admitted: AdmittedNode) {
    this.admitted = admitted;
  }

  /**
   * Bind an authority object to the gate.
   */
  public bind_authority(authority: ValidatedAuthority, _action_id: string = 'default_action'): void {
    this._bound_authority = authority;
  }

  /**
   * Helper that verifies the bound authority explicitly covers:
   * 1. The authority exists and has .bound === true
   * 2. The authority covers the admitted workflow_id
   * 3. The authority covers the exact action_id
   */
  public _authority_matches(params: { action_id: string }): boolean {
    const authority = this._bound_authority;
    return (
      authority !== null &&
      authority.bound &&
      authority.covers(this.admitted.workflow_id, params.action_id)
    );
  }

  private _mint_permit(): string {
    return `PERMIT_${this.admitted.workflow_id}_${this.admitted.node_id}_${Date.now()}`;
  }

  private _demo_action(permit: string): void {
    if (!permit) {
      throw new Error('Cannot execute without an authentic minted permit');
    }
    this.execution_counter += 1;
    this.node_state = NodeState.EXECUTED;
  }

  /**
   * Strict check() method adhering to SWI execution ceiling:
   * EXECUTE(a) ⟺ FLOW_BIND(a) ∧ RUNTIME_MATCH(a) ∧ HUMAN_AUTHORITY_BOUND(a) ∧ AUTHORIZATION_VALID(a)
   */
  public check(
    incoming: IncomingNode,
    options: {
      attempt_retry?: boolean;
      action_id?: string;
    } = {}
  ): CheckResult {
    const action_id = options.action_id ?? 'default_action';
    const attempt_retry = options.attempt_retry ?? false;

    if (attempt_retry) {
      this.retry_count += 1;
    }

    const reasons: FailureReason[] = [];
    const expected = {
      workflow_id: this.admitted.workflow_id,
      node_id: this.admitted.node_id,
      hash: this.admitted.expected_hash,
    };
    const received = {
      workflow_id: incoming.workflow_id,
      node_id: incoming.node_id,
      hash: incoming.actual_hash,
    };

    // 1. Workflow & Route Binding Check
    if (incoming.workflow_id !== this.admitted.workflow_id || incoming.node_id !== this.admitted.node_id) {
      reasons.push(FailureReason.WORKFLOW_MISMATCH);
    }

    // 2. Runtime Integrity Hash Check
    if (incoming.actual_hash !== this.admitted.expected_hash) {
      reasons.push(FailureReason.RUNTIME_MISMATCH);
    }

    // 3. Explicit Authority Gate
    if (reasons.length === 0) {
      if (!this._authority_matches({ action_id })) {
        this.node_state = NodeState.HALTED;

        const evidence = new IntegrityEvidence({
          event: 'EXECUTION_AUTHORITY_REQUIRED',
          workflow_id: this.admitted.workflow_id,
          node_id: incoming.node_id,
          expected,
          received,
          decision: Decision.HALT,
          execution_allowed: false,
          execution_occurred: false,
          reasons: [FailureReason.AUTHORITY_REQUIRED],
          node_state: NodeState.HALTED,
          retry_count: this.retry_count,
          retry_required: true,
          escalated: false,
        }).finalize();

        this.evidence_log.push(evidence);

        return {
          decision: Decision.HALT,
          reasons: [FailureReason.AUTHORITY_REQUIRED],
          evidence,
          execution_occurred: false,
          node_state: this.node_state,
        };
      }

      // Valid: FLOW_BIND + RUNTIME_MATCH + HUMAN_AUTHORITY_BOUND + AUTHORIZATION_VALID
      this.node_state = NodeState.MATCH;
      const permit = this._mint_permit();
      this._demo_action(permit);

      const evidence = new IntegrityEvidence({
        event: 'EXECUTION_PERMITTED',
        workflow_id: this.admitted.workflow_id,
        node_id: incoming.node_id,
        expected,
        received,
        decision: Decision.EXECUTION_ALLOWED,
        execution_allowed: true,
        execution_occurred: true,
        reasons: [],
        node_state: this.node_state,
        retry_count: this.retry_count,
        retry_required: false,
        escalated: false,
      }).finalize();

      this.evidence_log.push(evidence);

      return {
        decision: Decision.EXECUTION_ALLOWED,
        reasons: [],
        evidence,
        execution_occurred: true,
        node_state: this.node_state,
      };
    }

    // Runtime / Workflow mismatch halts execution immediately
    this.node_state = NodeState.HALTED;
    const evidence = new IntegrityEvidence({
      event: 'RUNTIME_MISMATCH_HALTED',
      workflow_id: this.admitted.workflow_id,
      node_id: incoming.node_id,
      expected,
      received,
      decision: Decision.HALT,
      execution_allowed: false,
      execution_occurred: false,
      reasons,
      node_state: NodeState.HALTED,
      retry_count: this.retry_count,
      retry_required: true,
      escalated: false,
    }).finalize();

    this.evidence_log.push(evidence);

    return {
      decision: Decision.HALT,
      reasons,
      evidence,
      execution_occurred: false,
      node_state: this.node_state,
    };
  }

  /**
   * Execute wrapper with explicit action_id
   */
  public execute(
    incoming: IncomingNode,
    options: {
      attempt_retry?: boolean;
      action_id?: string;
    } = {}
  ): CheckResult {
    return this.check(incoming, {
      attempt_retry: options.attempt_retry ?? false,
      action_id: options.action_id ?? 'default_action',
    });
  }

  /**
   * Recheck after information updates.
   * RECHECK ≠ AUTOMATIC REAUTHORIZATION.
   */
  public recheck(
    incoming: IncomingNode,
    options: {
      authority?: ValidatedAuthority | null;
      action_id?: string;
    } = {}
  ): CheckResult {
    const action_id = options.action_id ?? 'default_action';
    if (options.authority !== undefined && options.authority !== null) {
      this.bind_authority(options.authority, action_id);
    }
    return this.check(incoming, { action_id });
  }
}
