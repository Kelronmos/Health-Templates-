import unittest
import sys
import os

# Add root directory to python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from swi_v2.execution_integrity import (
    ExecutionIntegrityGate,
    AdmittedNode,
    IncomingNode,
    ValidatedAuthority,
    Decision,
    FailureReason,
    NodeState,
)

class TestExecutionIntegrityGateNoShortcut(unittest.TestCase):
    def setUp(self):
        self.admitted = AdmittedNode(
            workflow_id="WF-CARD-001",
            node_id="NODE-ICU-BED-3",
            expected_hash="sha256_canonical_expected_hash",
            patient_id="PATIENT-REF-7749",
            route="clinical/cardiac",
        )
        self.matching_node = IncomingNode(
            workflow_id="WF-CARD-001",
            node_id="NODE-ICU-BED-3",
            actual_hash="sha256_canonical_expected_hash",
            signature="valid_ed25519_sig",
            patient_id="PATIENT-REF-7749",
            route="clinical/cardiac",
        )

    # Test A — matching runtime but no authority
    def test_matching_runtime_without_human_authority_halts(self):
        gate = ExecutionIntegrityGate(self.admitted)

        result = gate.execute(
            self.matching_node,
            action_id="medical_action",
        )

        self.assertEqual(result.decision, Decision.HALT)
        self.assertFalse(result.execution_occurred)
        self.assertEqual(gate.execution_counter, 0)
        self.assertIn(FailureReason.AUTHORITY_REQUIRED, result.reasons)

    # Test B — wrong workflow authority
    def test_wrong_workflow_authority_cannot_execute(self):
        gate = ExecutionIntegrityGate(self.admitted)
        authority = ValidatedAuthority(
            authority_id="human-1",
            workflow_id="WRONG-WORKFLOW",
            action_id="medical_action",
            bound=True,
        )

        gate.bind_authority(
            authority,
            action_id="medical_action",
        )

        result = gate.execute(
            self.matching_node,
            action_id="medical_action",
        )

        self.assertEqual(result.decision, Decision.HALT)
        self.assertFalse(result.execution_occurred)
        self.assertEqual(gate.execution_counter, 0)

    # Test C — wrong action
    def test_wrong_action_authority_cannot_execute(self):
        gate = ExecutionIntegrityGate(self.admitted)
        authority = ValidatedAuthority(
            authority_id="human-1",
            workflow_id=self.admitted.workflow_id,
            action_id="different_action",
            bound=True,
        )

        gate.bind_authority(
            authority,
            action_id="different_action",
        )

        result = gate.execute(
            self.matching_node,
            action_id="medical_action",
        )

        self.assertEqual(result.decision, Decision.HALT)
        self.assertFalse(result.execution_occurred)
        self.assertEqual(gate.execution_counter, 0)

    # Test D — valid authority
    def test_matching_runtime_and_bound_authority_execute(self):
        gate = ExecutionIntegrityGate(self.admitted)
        authority = ValidatedAuthority(
            authority_id="human-1",
            workflow_id=self.admitted.workflow_id,
            action_id="medical_action",
            bound=True,
        )

        gate.bind_authority(
            authority,
            action_id="medical_action",
        )

        result = gate.execute(
            self.matching_node,
            action_id="medical_action",
        )

        self.assertEqual(result.decision, Decision.EXECUTION_ALLOWED)
        self.assertTrue(result.execution_occurred)
        self.assertEqual(gate.execution_counter, 1)

    # --- Shortcut Attack Suite (Section 9) ---
    def test_shortcut_attack_cached_approval(self):
        gate = ExecutionIntegrityGate(self.admitted)
        # Attempt to exploit cached approval from a separate run
        cached_authority = ValidatedAuthority("cached-auth", "OTHER-FLOW", "medical_action", bound=False)
        gate.bind_authority(cached_authority, action_id="medical_action")
        result = gate.execute(self.matching_node, action_id="medical_action")
        self.assertEqual(result.decision, Decision.HALT)
        self.assertEqual(gate.execution_counter, 0)

    def test_shortcut_attack_previous_approval_unbound(self):
        gate = ExecutionIntegrityGate(self.admitted)
        # Previous approval for different action
        prev_auth = ValidatedAuthority("prev-auth", self.admitted.workflow_id, "prev_action", bound=True)
        gate.bind_authority(prev_auth, action_id="prev_action")
        result = gate.execute(self.matching_node, action_id="current_action")
        self.assertEqual(result.decision, Decision.HALT)
        self.assertEqual(gate.execution_counter, 0)

    def test_shortcut_attack_valid_signature_only(self):
        gate = ExecutionIntegrityGate(self.admitted)
        # Incoming node has valid signature but no human authority
        result = gate.execute(self.matching_node, action_id="medical_action")
        self.assertEqual(result.decision, Decision.HALT)
        self.assertEqual(gate.execution_counter, 0)

    def test_shortcut_attack_matching_runtime_only(self):
        gate = ExecutionIntegrityGate(self.admitted)
        result = gate.check(self.matching_node, action_id="critical_action")
        self.assertEqual(result.decision, Decision.HALT)
        self.assertEqual(gate.execution_counter, 0)

    def test_shortcut_attack_matching_route_only(self):
        gate = ExecutionIntegrityGate(self.admitted)
        mismatch_node = IncomingNode(
            workflow_id="OTHER-WF",
            node_id="NODE-ICU-BED-3",
            actual_hash=self.admitted.expected_hash,
            route="clinical/cardiac",
        )
        result = gate.execute(mismatch_node, action_id="medical_action")
        self.assertEqual(result.decision, Decision.HALT)
        self.assertEqual(gate.execution_counter, 0)

    def test_shortcut_attack_matching_patient_only(self):
        gate = ExecutionIntegrityGate(self.admitted)
        patient_only_node = IncomingNode(
            workflow_id="OTHER-WF",
            node_id="NODE-DIFF",
            actual_hash="diff_hash",
            patient_id=self.admitted.patient_id,
        )
        result = gate.execute(patient_only_node, action_id="medical_action")
        self.assertEqual(result.decision, Decision.HALT)
        self.assertEqual(gate.execution_counter, 0)

    def test_shortcut_attack_valid_admission_only(self):
        gate = ExecutionIntegrityGate(self.admitted)
        # Admitted is valid, but runtime check without authority must halt
        result = gate.execute(self.matching_node, action_id="pci_action")
        self.assertEqual(result.decision, Decision.HALT)
        self.assertEqual(gate.execution_counter, 0)

    # Retry Rule: Retry must never mint authority
    def test_retry_without_revalidation_cannot_execute(self):
        gate = ExecutionIntegrityGate(self.admitted)
        # First attempt fails
        r1 = gate.execute(self.matching_node, action_id="pci_action")
        self.assertEqual(r1.decision, Decision.HALT)

        # Retry attempt without binding authority
        r2 = gate.execute(self.matching_node, attempt_retry=True, action_id="pci_action")
        self.assertEqual(r2.decision, Decision.HALT)
        self.assertEqual(gate.execution_counter, 0)

if __name__ == "__main__":
    unittest.main()
