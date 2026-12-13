"""Tests for Vision's Agent administration proxy."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from ohana_vision.administration import AgentAdministrationError
from ohana_vision.web import create_app


class FakeAdministrationClient:
    """Return deterministic administration documents."""

    def capabilities(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "operations": [
                "dhcp.read",
                "infrastructure.read",
            ],
        }

    def read_dhcp(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "server_node_id": "infra-01",
        }

    def read_network(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "interface": "eth0",
            "connection_name": "ohana-static",
            "method": "manual",
            "address": "192.168.1.10/24",
            "gateway": "192.168.1.1",
            "dns_servers": ["192.168.1.11", "192.168.1.12"],
            "active": True,
            "pending_change": None,
        }

    def write_network(
        self,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        return {
            "transaction_id": "network-transaction",
            "expires_at": "2026-07-30T14:00:00+02:00",
            "state": {
                **self.read_network(),
                **payload["settings"],
            },
        }

    def confirm_network(self, transaction_id: str) -> dict[str, Any]:
        return {
            **self.read_network(),
            "confirmed_transaction_id": transaction_id,
        }

    def rollback_network(self, transaction_id: str) -> dict[str, Any]:
        return {
            **self.read_network(),
            "rolled_back_transaction_id": transaction_id,
        }

    def write_dhcp(
        self,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        return payload

    def read_plugins(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "plugins": [
                {
                    "id": "dns",
                    "name": "DNS",
                }
            ],
        }

    def read_plugin(self, identifier: str) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "id": identifier,
        }

    def write_plugin(
        self,
        identifier: str,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        return {
            "id": identifier,
            **payload,
        }

    def test_plugin(self, identifier: str) -> dict[str, Any]:
        return {
            "plugin_id": identifier,
            "success": True,
        }

    def connect_backup_icloud(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {
            "configured": False,
            "requires_two_factor": True,
            "apple_id_received": payload.get("apple_id"),
        }

    def run_backup(self, target_id: str) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "target_id": target_id,
            "status": "accepted",
        }

    def read_worker_pairings(self) -> dict[str, Any]:
        return {
            "protocol_version": 1,
            "pairings": [
                {
                    "pairing_id": "11111111-1111-4111-8111-111111111111",
                    "worker_id": "katsuyu-bubule",
                    "verification_code": "ABCD-2345",
                    "status": "PENDING",
                }
            ],
        }

    def read_workers(self) -> dict[str, Any]:
        return {
            "protocol_version": 1,
            "workers": [
                {
                    "worker_id": "katsuyu-bubule",
                    "availability": "WAKING",
                    "woken_by_ohana": True,
                }
            ],
        }

    def read_wake_on_lan(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "enabled": True,
            "broadcast_address": "192.168.1.255",
            "port": 9,
            "wait_timeout_seconds": 180,
            "available_for_seconds": 30,
        }

    def wake_worker(self, worker_id: str) -> dict[str, Any]:
        return {
            "worker_id": worker_id,
            "availability": "WAKING",
            "woken_by_ohana": True,
        }

    def read_companion_pairings(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "pairings": [
                {
                    "pairing_id": "33333333-3333-4333-8333-333333333333",
                    "device_name": "iPhone de Cédric",
                    "verification_code": "OHANA-24",
                    "status": "PENDING",
                }
            ],
        }

    def read_companions(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "devices": [
                {
                    "device_id": "44444444-4444-4444-8444-444444444444",
                    "device_name": "iPhone de Cédric",
                    "status": "ACTIVE",
                }
            ],
        }

    def read_tsunade_incidents(self, state: str = "all") -> dict[str, Any]:
        return {
            "schema_version": 1,
            "state": state,
            "incidents": [
                {
                    "incident_id": "11111111-1111-4111-8111-111111111111",
                    "workflow_state": "in_progress",
                }
            ],
        }

    def read_tsunade_incident(self, incident_id: str) -> dict[str, Any]:
        return {"incident_id": incident_id, "events": []}

    def diagnose_tsunade_incident(self, incident_id: str) -> dict[str, Any]:
        return {"incident_id": incident_id, "status": "AI_QUEUED"}

    def request_tsunade_log_check(self) -> dict[str, Any]:
        return {
            "job_id": "55555555-5555-4555-8555-555555555555",
            "type": "logs.health_check",
            "status": "QUEUED",
        }

    def read_tsunade_log_policy(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "enabled": True,
            "schedule": "0 5 * * *",
            "sources": ["ha-01", "linky-01", "zwave-01"],
            "window_hours": 24,
            "max_bytes_per_source": 2097152,
            "timeout_seconds": 900,
        }

    def write_tsunade_log_policy(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {
            "schema_version": 1,
            **payload,
        }

    def declare_manual_resolution(
        self, incident_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {"incident_id": incident_id, "status": "verifying", **payload}

    def read_experiences(self) -> dict[str, Any]:
        return {"schema_version": 1, "experiences": [{"experience_id": "e1"}]}

    def set_experience_state(
        self, experience_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {"experience_id": experience_id, **payload}

    def request_preventive_backfill(self) -> dict[str, Any]:
        return {"type": "trends.history_backfill", "status": "QUEUED"}

    def read_preventive(self) -> dict[str, Any]:
        return {"schema_version": 1, "status": "stable", "watch": []}

    def read_agent_vitals(self) -> dict[str, Any]:
        return {"schema_version": 1, "scheduler": {"state": "on_time"}}

    def read_system_updates(self) -> dict[str, Any]:
        return {"status": "security_updates", "security_count": 3}

    def read_memory_diagnostics(self) -> dict[str, Any]:
        return {"schema_version": 1, "trace": {"tracing": False}}

    def control_memory_trace(self, action: str) -> dict[str, Any]:
        return {"tracing": action == "start"}

    def request_system_update(self, action: str) -> dict[str, Any]:
        return {"started": True, "busy": False, "action": action}

    def search_incident_history(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {"filters": payload, "incidents": []}

    def read_incident_timeline(self) -> dict[str, Any]:
        return {"incidents": [], "repairs": []}

    def read_equipment_history(self, equipment_id: str) -> dict[str, Any]:
        return {"equipment_id": equipment_id}

    def read_similar_incidents(self, incident_id: str) -> dict[str, Any]:
        return {"incident_id": incident_id, "similar": []}

    def list_older_incidents(self, incident_id: str) -> dict[str, Any]:
        return {"before": incident_id, "has_more": False, "incidents": []}

    def read_restore_tests(self) -> dict[str, Any]:
        return {"schema_version": 1, "max_age_days": 180, "targets": []}

    def declare_restore_test(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {**payload, "id": 1}

    def request_archive_check(self, payload: dict[str, Any]) -> dict[str, Any]:
        target = payload.get("target")
        return {"started": [target] if target else ["ha-01", "infra-01"], "busy": False}

    def mute_preventive(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {**payload, "muted_until": "2026-10-29T12:00:00+01:00"}

    def unmute_preventive(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {**payload, "muted_until": None}

    def read_accepted_log_signatures(self) -> dict[str, Any]:
        return {
            "schema_version": 1,
            "signatures": list(self.accepted),
            "components": list(getattr(self, "accepted_components", [])),
        }

    def read_repair_statistics(self) -> dict[str, Any]:
        return {"schema_version": 1, "periods": {"all": {"proposed": 2}}, "ranking": []}

    def accept_log_component(self, payload: dict[str, Any]) -> dict[str, Any]:
        self.accepted_components = [*getattr(self, "accepted_components", []), payload]
        return self.read_accepted_log_signatures()

    def revoke_log_component(self, payload: dict[str, Any]) -> dict[str, Any]:
        self.accepted_components.remove(payload)
        return self.read_accepted_log_signatures()

    def accept_log_signature(self, payload: dict[str, Any]) -> dict[str, Any]:
        self.accepted.append(payload)
        return self.read_accepted_log_signatures()

    def revoke_log_signature(self, payload: dict[str, Any]) -> dict[str, Any]:
        self.accepted.remove(payload)
        return self.read_accepted_log_signatures()

    def read_job(self, job_id: str) -> dict[str, Any]:
        return {
            "job_id": job_id,
            "type": "logs.health_check",
            "status": "SUCCEEDED",
        }

    def request_tsunade_log_investigation(
        self, incident_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {
            "incident_id": incident_id,
            "type": "logs.investigate",
            "status": "QUEUED",
            "parameters": payload,
        }

    def extend_tsunade_log_investigation(
        self, incident_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {"incident_id": incident_id, "status": "authorized", **payload}

    def propose_tsunade_repair(
        self, incident_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {"incident_id": incident_id, "status": "proposed", **payload}

    def authorize_tsunade_repair(
        self, incident_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {"incident_id": incident_id, "status": "verifying", **payload}

    def confirm_tsunade_experience(
        self, incident_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {"incident_id": incident_id, "success_count": 1, **payload}

    def refuse_tsunade_repair(
        self, incident_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {"incident_id": incident_id, "status": "refused", **payload}

    def defer_tsunade_repair(
        self, incident_id: str, payload: dict[str, Any]
    ) -> dict[str, Any]:
        return {"incident_id": incident_id, "status": "proposed", **payload}

    def approve_worker_pairing(self, pairing_id: str) -> dict[str, Any]:
        return {"pairing_id": pairing_id, "status": "APPROVED"}

    def reject_worker_pairing(self, pairing_id: str) -> dict[str, Any]:
        return {"pairing_id": pairing_id, "status": "REJECTED"}

    def approve_companion_pairing(self, pairing_id: str) -> dict[str, Any]:
        return {"pairing_id": pairing_id, "status": "APPROVED"}

    def reject_companion_pairing(self, pairing_id: str) -> dict[str, Any]:
        return {"pairing_id": pairing_id, "status": "REJECTED"}

    def revoke_companion(self, device_id: str) -> dict[str, Any]:
        return {"device_id": device_id, "status": "REVOKED"}

    def read_infrastructure(self) -> dict[str, Any]:
        return {
            "infrastructure": {
                "id": "ohana-house",
            },
        }

    def write_infrastructure(
        self,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        return payload


def make_client(
    administration_client: Any = None,
) -> TestClient:
    return TestClient(
        create_app(
            administration_client=(administration_client),
        )
    )


def test_administration_routes_require_configured_agent() -> None:
    response = make_client().get("/api/administration/capabilities")

    assert response.status_code == 503


def test_administration_routes_proxy_agent_documents() -> None:
    client = make_client(FakeAdministrationClient())

    capabilities = client.get("/api/administration/capabilities")
    dhcp = client.get("/api/administration/dhcp")
    network = client.get("/api/administration/network")
    infrastructure = client.get("/api/administration/infrastructure")
    plugins = client.get("/api/administration/plugins")
    plugin = client.get("/api/administration/plugins/dns")
    pairings = client.get("/api/administration/workers/pairings")
    workers = client.get("/api/administration/workers")
    wake_on_lan = client.get("/api/administration/workers/wake-on-lan")
    wake_test = client.post("/api/administration/workers/katsuyu-bubule/wake")
    companion_pairings = client.get("/api/administration/companions/pairings")
    companions = client.get("/api/administration/companions")
    incidents = client.get("/api/administration/tsunade/incidents?state=all")
    incident = client.get(
        "/api/administration/tsunade/incidents/11111111-1111-4111-8111-111111111111"
    )
    diagnosis = client.post(
        "/api/administration/tsunade/incidents/"
        "11111111-1111-4111-8111-111111111111/diagnose"
    )
    log_check = client.post("/api/administration/tsunade/incidents/logs/check")
    log_policy = client.get("/api/administration/tsunade/incidents/logs")
    job = client.get("/api/administration/jobs/55555555-5555-4555-8555-555555555555")
    log_investigation = client.post(
        "/api/administration/tsunade/incidents/"
        "11111111-1111-4111-8111-111111111111/logs/investigate",
        json={"pattern": "Node 17"},
    )
    log_extension = client.post(
        "/api/administration/tsunade/incidents/"
        "11111111-1111-4111-8111-111111111111/logs/investigate/extend",
        json={"source": "vision", "authorized_by": "utilisateur Vision"},
    )
    repair_proposal = client.post(
        "/api/administration/tsunade/incidents/"
        "11111111-1111-4111-8111-111111111111/repairs",
        json={"operation": "restart_service"},
    )
    repair_authorization = client.post(
        "/api/administration/tsunade/incidents/"
        "11111111-1111-4111-8111-111111111111/repairs/authorize",
        json={"repair_id": "22222222-2222-4222-8222-222222222222"},
    )
    experience = client.post(
        "/api/administration/tsunade/incidents/"
        "11111111-1111-4111-8111-111111111111/experience",
        json={"confirm": True},
    )
    repair_refusal = client.post(
        "/api/administration/tsunade/incidents/"
        "11111111-1111-4111-8111-111111111111/repairs/refuse",
        json={"repair_id": "22222222-2222-4222-8222-222222222222"},
    )
    repair_deferral = client.post(
        "/api/administration/tsunade/incidents/"
        "11111111-1111-4111-8111-111111111111/repairs/defer",
        json={"repair_id": "22222222-2222-4222-8222-222222222222"},
    )
    assert repair_refusal.json()["status"] == "refused"
    assert repair_deferral.json()["status"] == "proposed"

    assert capabilities.status_code == 200
    assert "dhcp.read" in capabilities.json()["operations"]
    assert dhcp.json()["server_node_id"] == "infra-01"
    assert network.json()["address"] == "192.168.1.10/24"
    assert network.json()["dns_servers"] == ["192.168.1.11", "192.168.1.12"]
    assert infrastructure.json()["infrastructure"]["id"] == "ohana-house"
    assert plugins.json()["plugins"][0]["id"] == "dns"
    assert plugin.json()["id"] == "dns"
    assert pairings.json()["pairings"][0]["worker_id"] == "katsuyu-bubule"
    assert workers.json()["workers"][0]["availability"] == "WAKING"
    assert wake_on_lan.json()["broadcast_address"] == "192.168.1.255"
    assert wake_test.json()["worker_id"] == "katsuyu-bubule"
    assert wake_test.json()["availability"] == "WAKING"
    assert companion_pairings.json()["pairings"][0]["verification_code"] == ("OHANA-24")
    assert companions.json()["devices"][0]["status"] == "ACTIVE"
    assert incidents.json()["incidents"][0]["workflow_state"] == "in_progress"
    assert incident.json()["events"] == []
    assert diagnosis.json()["status"] == "AI_QUEUED"
    assert log_check.json()["status"] == "QUEUED"
    assert log_policy.json()["schedule"] == "0 5 * * *"
    assert job.json()["status"] == "SUCCEEDED"
    assert log_check.json()["type"] == "logs.health_check"
    assert log_investigation.json()["parameters"]["pattern"] == "Node 17"
    assert log_extension.json()["status"] == "authorized"
    assert log_extension.json()["source"] == "vision"
    assert repair_proposal.json()["status"] == "proposed"
    assert repair_authorization.json()["status"] == "verifying"
    assert experience.json()["success_count"] == 1


def test_administration_routes_proxy_writes() -> None:
    client = make_client(FakeAdministrationClient())

    dhcp_response = client.put(
        "/api/administration/dhcp",
        json={"schema_version": 1},
    )
    network_response = client.put(
        "/api/administration/network",
        json={
            "schema_version": 1,
            "rollback_seconds": 90,
            "settings": {
                "interface": "eth0",
                "method": "manual",
                "address": "192.168.1.20/24",
                "gateway": "192.168.1.1",
                "dns_servers": ["192.168.1.11"],
            },
        },
    )
    network_confirm_response = client.post(
        "/api/administration/network/network-transaction/confirm",
    )
    network_rollback_response = client.post(
        "/api/administration/network/network-transaction/rollback",
    )
    infrastructure_response = client.put(
        "/api/administration/infrastructure",
        json={"nodes": []},
    )
    plugin_response = client.put(
        "/api/administration/plugins/dns",
        json={
            "enabled": False,
            "configuration": {},
        },
    )
    plugin_test_response = client.post(
        "/api/administration/plugins/dns/test",
    )
    icloud_response = client.post(
        "/api/administration/plugins/backup/icloud/connect",
        json={"apple_id": "user@example.com", "password": "secret"},
    )
    backup_response = client.post(
        "/api/administration/plugins/backup/targets/ha-01/run",
    )
    log_policy_response = client.put(
        "/api/administration/tsunade/incidents/logs",
        json={
            "enabled": True,
            "schedule": "30 6 * * *",
            "sources": ["ha-01"],
            "window_hours": 12,
            "max_bytes_per_source": 1048576,
            "timeout_seconds": 600,
        },
    )
    pairing_id = "11111111-1111-4111-8111-111111111111"
    pairing_approved = client.post(
        f"/api/administration/workers/pairings/{pairing_id}/approve"
    )
    pairing_rejected = client.post(
        f"/api/administration/workers/pairings/{pairing_id}/reject"
    )
    companion_pairing_id = "33333333-3333-4333-8333-333333333333"
    companion_pairing_approved = client.post(
        f"/api/administration/companions/pairings/{companion_pairing_id}/approve"
    )
    companion_pairing_rejected = client.post(
        f"/api/administration/companions/pairings/{companion_pairing_id}/reject"
    )
    companion_revoked = client.post(
        "/api/administration/companions/44444444-4444-4444-8444-444444444444/revoke"
    )

    assert dhcp_response.json() == {"schema_version": 1}
    assert network_response.json()["transaction_id"] == "network-transaction"
    assert network_response.json()["state"]["address"] == "192.168.1.20/24"
    assert network_confirm_response.json()["confirmed_transaction_id"] == (
        "network-transaction"
    )
    assert network_rollback_response.json()["rolled_back_transaction_id"] == (
        "network-transaction"
    )
    assert infrastructure_response.json() == {"nodes": []}
    assert plugin_response.json()["id"] == "dns"
    assert plugin_response.json()["enabled"] is False
    assert plugin_test_response.json() == {
        "plugin_id": "dns",
        "success": True,
    }
    assert icloud_response.json() == {
        "configured": False,
        "requires_two_factor": True,
        "apple_id_received": "user@example.com",
    }
    assert backup_response.json() == {
        "schema_version": 1,
        "target_id": "ha-01",
        "status": "accepted",
    }
    assert log_policy_response.json()["schedule"] == "30 6 * * *"
    assert pairing_approved.json()["status"] == "APPROVED"
    assert pairing_rejected.json()["status"] == "REJECTED"
    assert companion_pairing_approved.json()["status"] == "APPROVED"
    assert companion_pairing_rejected.json()["status"] == "REJECTED"
    assert companion_revoked.json()["status"] == "REVOKED"


def test_administration_routes_translate_agent_errors() -> None:
    class FailingClient(FakeAdministrationClient):
        def read_dhcp(self) -> dict[str, Any]:
            raise AgentAdministrationError(
                "invalid DHCP configuration",
                status_code=422,
            )

    response = make_client(FailingClient()).get("/api/administration/dhcp")

    assert response.status_code == 422
    assert response.json()["detail"] == ("invalid DHCP configuration")


def test_administration_gateway_errors_log_the_agent_cause(caplog) -> None:
    # 28 September: sixteen 502 on the incident list, none with a cause.
    class TimingOutClient(FakeAdministrationClient):
        def read_dhcp(self) -> dict[str, Any]:
            raise AgentAdministrationError(
                "Ohana-Agent administration is unavailable: timed out"
            )

    with caplog.at_level("WARNING", logger="ohana_vision.web.routers.administration"):
        response = make_client(TimingOutClient()).get("/api/administration/dhcp")

    assert response.status_code == 502
    assert [
        record.getMessage()
        for record in caplog.records
        if record.name == "ohana_vision.web.routers.administration"
    ] == [
        "Ohana-Agent administration failed: "
        "Ohana-Agent administration is unavailable: timed out"
    ]


def test_administration_routes_proxy_accepted_log_signatures() -> None:
    fake = FakeAdministrationClient()
    fake.accepted = []
    client = make_client(fake)
    signature = {"source": "ha-01", "signature": "tapo max retries"}

    accepted = client.post(
        "/api/administration/tsunade/incidents/logs/accepted", json=signature
    )
    listed = client.get("/api/administration/tsunade/incidents/logs/accepted")
    revoked = client.post(
        "/api/administration/tsunade/incidents/logs/accepted/revoke", json=signature
    )

    assert accepted.json()["signatures"] == [signature]
    assert listed.json()["signatures"] == [signature]
    assert revoked.json()["signatures"] == []


def test_administration_routes_proxy_accepted_log_components() -> None:
    fake = FakeAdministrationClient()
    fake.accepted = []
    client = make_client(fake)
    component = {"source": "ha-01", "component": "tapo_control", "label": "Tapo"}

    accepted = client.post(
        "/api/administration/tsunade/incidents/logs/accepted-components",
        json=component,
    )
    revoked = client.post(
        "/api/administration/tsunade/incidents/logs/accepted-components/revoke",
        json=component,
    )

    assert accepted.json()["components"] == [component]
    assert revoked.json()["components"] == []


def test_administration_routes_proxy_repair_statistics() -> None:
    client = make_client(FakeAdministrationClient())

    response = client.get("/api/administration/tsunade/repairs/statistics")

    assert response.status_code == 200
    assert response.json()["periods"]["all"]["proposed"] == 2


def test_administration_routes_proxy_known_repairs() -> None:
    client = make_client(FakeAdministrationClient())

    listed = client.get("/api/administration/tsunade/experiences")
    disabled = client.post(
        "/api/administration/tsunade/experiences/e1/state",
        json={"state": "disabled"},
    )

    assert listed.json()["experiences"] == [{"experience_id": "e1"}]
    assert disabled.json() == {"experience_id": "e1", "state": "disabled"}


def test_administration_routes_proxy_the_preventive_synthesis() -> None:
    client = make_client(FakeAdministrationClient())

    response = client.get("/api/administration/tsunade/preventive")

    assert response.json() == {"schema_version": 1, "status": "stable", "watch": []}
    queued = client.post("/api/administration/tsunade/preventive/backfill")
    assert queued.json() == {"type": "trends.history_backfill", "status": "QUEUED"}


def test_administration_routes_proxy_the_incident_history() -> None:
    client = make_client(FakeAdministrationClient())

    searched = client.get(
        "/api/administration/tsunade/history",
        params={"equipment_id": "infra-01", "outcome": "repaired"},
    )
    timeline = client.get("/api/administration/tsunade/timeline")
    sheet = client.get("/api/administration/tsunade/equipment/infra-01/history")
    similar = client.get("/api/administration/tsunade/incidents/i-1/similar")
    older = client.get("/api/administration/tsunade/incidents/i-1/older")

    assert searched.json()["filters"] == {
        "equipment_id": "infra-01",
        "outcome": "repaired",
        "limit": 200,
    }
    assert timeline.json() == {"incidents": [], "repairs": []}
    assert sheet.json() == {"equipment_id": "infra-01"}
    assert similar.json() == {"incident_id": "i-1", "similar": []}
    assert older.json() == {"before": "i-1", "has_more": False, "incidents": []}


def test_administration_routes_proxy_the_restore_tests() -> None:
    client = make_client(FakeAdministrationClient())

    listed = client.get("/api/administration/tsunade/backups/restore-tests")
    declared = client.post(
        "/api/administration/tsunade/backups/restore-tests",
        json={"target": "ha-01", "outcome": "ok"},
    )

    assert listed.json() == {"schema_version": 1, "max_age_days": 180, "targets": []}
    assert declared.json() == {"target": "ha-01", "outcome": "ok", "id": 1}
    verified = client.post(
        "/api/administration/tsunade/backups/archives/verify",
        json={"target": "infra-01"},
    )
    assert verified.json() == {"started": ["infra-01"], "busy": False}


def test_administration_routes_proxy_preventive_mutes() -> None:
    client = make_client(FakeAdministrationClient())
    payload = {"rule": "memory_growth", "subject": "infra-01:memory_percent"}

    muted = client.post("/api/administration/tsunade/preventive/mute", json=payload)
    unmuted = client.post("/api/administration/tsunade/preventive/unmute", json=payload)

    assert muted.json()["muted_until"].startswith("2026-10-29")
    assert unmuted.json()["muted_until"] is None


def test_administration_routes_proxy_the_agent_vitals_detail() -> None:
    client = make_client(FakeAdministrationClient())

    response = client.get("/api/administration/agent/vitals")

    assert response.json()["scheduler"] == {"state": "on_time"}


def test_administration_routes_proxy_the_system_updates() -> None:
    client = make_client(FakeAdministrationClient())

    response = client.get("/api/administration/agent/system-updates")

    assert response.json() == {"status": "security_updates", "security_count": 3}


def test_administration_routes_proxy_the_memory_diagnostics() -> None:
    client = make_client(FakeAdministrationClient())

    report = client.get("/api/administration/agent/diagnostics/memory")
    started = client.post(
        "/api/administration/agent/diagnostics/memory/trace", json={"action": "start"}
    )

    assert report.json()["trace"] == {"tracing": False}
    assert started.json() == {"tracing": True}


def test_administration_routes_proxy_the_system_update_actions() -> None:
    client = make_client(FakeAdministrationClient())

    refresh = client.post("/api/administration/agent/system-updates/refresh")
    apply = client.post("/api/administration/agent/system-updates/apply")
    reboot = client.post("/api/administration/agent/system-updates/reboot")

    assert reboot.json() == {"started": True, "busy": False, "action": "reboot"}
    assert refresh.json() == {"started": True, "busy": False, "action": "refresh"}
    # The Agent names the apt action "apply" for the owner's confirmed upgrade.
    assert apply.json()["action"] == "apply"


def test_administration_routes_proxy_a_manual_resolution() -> None:
    client = make_client(FakeAdministrationClient())

    declared = client.post(
        "/api/administration/tsunade/incidents/i1/manual-resolution",
        json={"description": "Câble rebranché"},
    )

    assert declared.json() == {
        "incident_id": "i1",
        "status": "verifying",
        "description": "Câble rebranché",
    }


def test_adguard_capability_is_relayed_without_returning_credentials():
    class AdGuardClient(FakeAdministrationClient):
        def read_adguard_sync(self):
            return {"installed": True, "origin": {"password_configured": True}}

        def write_adguard_sync(self, payload):
            self.saved = payload
            return self.read_adguard_sync()

        def activate_adguard_sync(self, enabled):
            self.enabled = enabled
            return {"enabled": enabled}

    fake = AdGuardClient()
    client = make_client(fake)
    assert client.get("/api/administration/adguard-sync").json()["installed"]
    response = client.put(
        "/api/administration/adguard-sync",
        json={
            "origin": {"password": "private"},
            "replica": {"password": "other-private"},
        },
    )
    assert response.status_code == 200
    assert "private" not in response.text
    assert fake.saved["origin"]["password"] == "private"
    response = client.put(
        "/api/administration/adguard-sync/activation", json={"enabled": True}
    )
    assert response.json() == {"enabled": True}
    assert fake.enabled is True
