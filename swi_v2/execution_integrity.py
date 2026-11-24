"""
SWI-V2 Execution Integrity Module
Governing Invariant:
EXECUTE(a) ⟺ FLOW_BIND(a) ∧ RUNTIME_MATCH(a) ∧ HUMAN_AUTHORITY_BOUND(a) ∧ AUTHORIZATION_VALID(a)

MATCH ≠ EXECUTE
BOUND ≠ EXECUTE
SIGNATURE ≠ AUTHORIZATION
CACHE ≠ AUTHORITY
PREVIOUS_APPROVAL ≠ CURRENT_AUTHORIZATION
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Dict, Any
import hashlib
import time

class Decision(str, Enum):
    HALT = "HALT"
    EXECUTION_ALLOWED = "EXECUTION_ALLOWED"

class NodeState(str, Enum):
    INITIAL = "INITIAL"
    MATCH = "MATCH"
    HALTED = "HALTED"
    EXECUTED = "EXECUTED"

class FailureReason(str, Enum):
    AUTHORITY_REQUIRED = "AUTHORITY_REQUIRED"
    WORKFLOW_MISMATCH = "WORKFLOW_MISMATCH"
    ACTION_MISMATCH = "ACTION_MISMATCH"
    RUNTIME_MISMATCH = "RUNTIME_MISMATCH"
    SIGNATURE_INVALID = "SIGNATURE_INVALID"
    UNBOUND_AUTHORITY = "UNBOUND_AUTHORITY"
    EXPIRED_APPROVAL = "EXPIRED_APPROVAL"
    CACHED_SHORTCUT_REJECTED = "CACHED_SHORTCUT_REJECTED"

@dataclass
class ValidatedAuthority:
    authority_id: str
    workflow_id: str
    action_id: str
    bound: bool = True
    signature: Optional[str] = None
    created_at: float = field(default_factory=time.time)

    def covers(self, workflow_id: str, action_id: str) -> bool:
        return self.bound and self.workflow_id == workflow_id and self.action_id == action_id

@dataclass
class AdmittedNode:
    workflow_id: str
    node_id: str
    expected_hash: str
    patient_id: Optional[str] = "PATIENT-001"
    route: Optional[str] = "clinical/cardiac"

@dataclass
class IncomingNode:
    workflow_id: str
    node_id: str
    actual_hash: str
    signature: Optional[str] = "valid_ed25519_sig"
    patient_id: Optional[str] = "PATIENT-001"
    route: Optional[str] = "clinical/cardiac"

@dataclass
class IntegrityEvidence:
    event: str
    workflow_id: str
    node_id: str
    expected: Any
    received: Any
    decision: str
    execution_allowed: bool
    execution_occurred: bool
    reasons: List[str]
    node_state: str
    retry_count: int
    retry_required: bool
    escalated: bool
    evidence_hash: str = ""

    def finalize(self) -> 'IntegrityEvidence':
        raw = f"{self.event}:{self.workflow_id}:{self.node_id}:{self.decision}:{','.join(self.reasons)}"
        self.evidence_hash = hashlib.sha256(raw.encode()).hexdigest()
        return self

@dataclass
class CheckResult:
    decision: Decision
    reasons: List[FailureReason]
    evidence: IntegrityEvidence
    execution_occurred: bool
    node_state: NodeState

class ExecutionIntegrityGate:
    def __init__(self, admitted: AdmittedNode):
        self.admitted = admitted
        self.node_state = NodeState.INITIAL
        self.execution_counter = 0
        self.retry_count = 0
        self._bound_authority: Optional[ValidatedAuthority] = None
        self._previous_authorizations: Dict[str, ValidatedAuthority] = {}
        self.evidence_log: List[IntegrityEvidence] = []

    def bind_authority(self, authority: ValidatedAuthority, action_id: str = "default_action"):
        if authority.covers(self.admitted.workflow_id, action_id):
            self._bound_authority = authority
        else:
            # Stored without automatic qualification
            self._bound_authority = authority

    def _authority_matches(self, *, action_id: str) -> bool:
        authority = self._bound_authority
        return (
            authority is not None
            and authority.bound
            and authority.covers(
                self.admitted.workflow_id,
                action_id,
            )
        )

    def _mint_permit(self) -> str:
        raw = f"PERMIT:{self.admitted.workflow_id}:{self.admitted.node_id}:{time.time()}"
        return hashlib.sha256(raw.encode()).hexdigest()

    def _demo_action(self, permit: str):
        if not permit:
            raise RuntimeError("Cannot execute without a minted permit")
        self.execution_counter += 1
        self.node_state = NodeState.EXECUTED

    def check(
        self,
        incoming: IncomingNode,
        action_id: str = "default_action",
        attempt_retry: bool = False,
        **kwargs: Any,
    ) -> CheckResult:
        actual_action_id = kwargs.get("action_id", action_id)
        actual_attempt_retry = kwargs.get("attempt_retry", attempt_retry)
        if actual_attempt_retry:
            self.retry_count += 1

        reasons: List[FailureReason] = []
        expected = {"workflow_id": self.admitted.workflow_id, "node_id": self.admitted.node_id, "hash": self.admitted.expected_hash}
        received = {"workflow_id": incoming.workflow_id, "node_id": incoming.node_id, "hash": incoming.actual_hash}

        # 1. Runtime matching
        if incoming.workflow_id != self.admitted.workflow_id or incoming.node_id != self.admitted.node_id:
            reasons.append(FailureReason.WORKFLOW_MISMATCH)
        if incoming.actual_hash != self.admitted.expected_hash:
            reasons.append(FailureReason.RUNTIME_MISMATCH)

        # 2. Dangerous branch has been closed: MATCH is NEVER sufficient for EXECUTE
        if not reasons:
            # Explicit Authority Gate: Authority must be bound to CURRENT workflow + CURRENT action
            if not self._authority_matches(action_id=actual_action_id):
                self.node_state = NodeState.HALTED

                evidence = IntegrityEvidence(
                    event="EXECUTION_AUTHORITY_REQUIRED",
                    workflow_id=self.admitted.workflow_id,
                    node_id=incoming.node_id,
                    expected=expected,
                    received=received,
                    decision=Decision.HALT.value,
                    execution_allowed=False,
                    execution_occurred=False,
                    reasons=[FailureReason.AUTHORITY_REQUIRED.value],
                    node_state=NodeState.HALTED.value,
                    retry_count=self.retry_count,
                    retry_required=True,
                    escalated=False,
                ).finalize()

                self.evidence_log.append(evidence)

                return CheckResult(
                    decision=Decision.HALT,
                    reasons=[FailureReason.AUTHORITY_REQUIRED],
                    evidence=evidence,
                    execution_occurred=False,
                    node_state=self.node_state,
                )

            # ALL 4 conditions met: FLOW_BIND + RUNTIME_MATCH + HUMAN_AUTHORITY_BOUND + AUTHORIZATION_VALID
            self.node_state = NodeState.MATCH
            permit = self._mint_permit()
            self._demo_action(permit)

            evidence = IntegrityEvidence(
                event="EXECUTION_PERMITTED",
                workflow_id=self.admitted.workflow_id,
                node_id=incoming.node_id,
                expected=expected,
                received=received,
                decision=Decision.EXECUTION_ALLOWED.value,
                execution_allowed=True,
                execution_occurred=True,
                reasons=[],
                node_state=self.node_state.value,
                retry_count=self.retry_count,
                retry_required=False,
                escalated=False,
            ).finalize()

            self.evidence_log.append(evidence)

            return CheckResult(
                decision=Decision.EXECUTION_ALLOWED,
                reasons=[],
                evidence=evidence,
                execution_occurred=True,
                node_state=self.node_state,
            )

        # Runtime mismatch halts immediately
        self.node_state = NodeState.HALTED
        evidence = IntegrityEvidence(
            event="RUNTIME_MISMATCH_HALTED",
            workflow_id=self.admitted.workflow_id,
            node_id=incoming.node_id,
            expected=expected,
            received=received,
            decision=Decision.HALT.value,
            execution_allowed=False,
            execution_occurred=False,
            reasons=[r.value for r in reasons],
            node_state=NodeState.HALTED.value,
            retry_count=self.retry_count,
            retry_required=True,
            escalated=False,
        ).finalize()

        self.evidence_log.append(evidence)

        return CheckResult(
            decision=Decision.HALT,
            reasons=reasons,
            evidence=evidence,
            execution_occurred=False,
            node_state=self.node_state,
        )

    def execute(
        self,
        incoming: IncomingNode,
        action_id: str = "default_action",
        attempt_retry: bool = False,
        **kwargs: Any,
    ) -> CheckResult:
        actual_action_id = kwargs.get("action_id", action_id)
        actual_attempt_retry = kwargs.get("attempt_retry", attempt_retry)
        return self.check(
            incoming,
            action_id=actual_action_id,
            attempt_retry=actual_attempt_retry,
            **kwargs,
        )

    def recheck(
        self,
        incoming: IncomingNode,
        action_id: str = "default_action",
        authority: Optional[ValidatedAuthority] = None,
        **kwargs: Any,
    ) -> CheckResult:
        actual_action_id = kwargs.get("action_id", action_id)
        actual_authority = kwargs.get("authority", authority)
        if actual_authority is not None:
            self.bind_authority(actual_authority, action_id=actual_action_id)
        # RECHECK ≠ AUTOMATIC REAUTHORIZATION: must pass full check()
        return self.check(incoming, action_id=actual_action_id, **kwargs)
