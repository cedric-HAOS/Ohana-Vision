"""Administration routes proxied to the Agent-owned API."""

import logging
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request, status

from ohana_vision.administration import (
    AgentAdministrationClient,
    AgentAdministrationError,
)

LOGGER = logging.getLogger(__name__)

router = APIRouter(
    prefix="/administration",
    tags=["administration"],
)


def _client(request: Request) -> AgentAdministrationClient:
    client = request.app.state.administration_client

    if client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Ohana-Agent administration is not configured",
        )

    return client


def _call(operation: Any) -> dict[str, Any]:
    try:
        return operation()
    except AgentAdministrationError as error:
        if error.status_code is not None and 400 <= error.status_code < 500:
            status_code = error.status_code
        else:
            status_code = status.HTTP_502_BAD_GATEWAY
            # The access log line only shows "502": keep the Agent-side cause.
            LOGGER.warning("Ohana-Agent administration failed: %s", error)

        raise HTTPException(
            status_code=status_code,
            detail=str(error),
        ) from error


@router.get("/capabilities")
def read_capabilities(request: Request) -> dict[str, Any]:
    """Discover the administration operations exposed by Agent."""
    client = _client(request)
    return _call(client.capabilities)


@router.get("/dhcp")
def read_dhcp(request: Request) -> dict[str, Any]:
    """Read DHCP configuration and active leases."""
    client = _client(request)
    return _call(client.read_dhcp)


@router.put("/dhcp")
def write_dhcp(
    request: Request,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Validate and apply a complete DHCP configuration through Agent."""
    client = _client(request)
    return _call(
        lambda: client.write_dhcp(payload),
    )


@router.put("/workers/wake-on-lan")
def write_wake_on_lan(
    payload: dict[str, Any],
    request: Request,
) -> dict[str, Any]:
    """Enable or disable Agent-owned Wake-on-LAN."""
    client = _client(request)
    return _call(
        lambda: client.write_wake_on_lan(
            payload.get("enabled"),
        )
    )


@router.get("/adguard-sync")
def read_adguard_sync(request: Request) -> dict[str, Any]:
    return _call(_client(request).read_adguard_sync)


@router.put("/adguard-sync")
def write_adguard_sync(request: Request, payload: dict[str, Any]) -> dict[str, Any]:
    return _call(lambda: _client(request).write_adguard_sync(payload))


@router.put("/adguard-sync/activation")
def activate_adguard_sync(request: Request, payload: dict[str, Any]) -> dict[str, Any]:
    return _call(lambda: _client(request).activate_adguard_sync(payload.get("enabled")))


@router.get("/network")
def read_network(request: Request) -> dict[str, Any]:
    """Read the Agent host NetworkManager state."""
    client = _client(request)
    return _call(client.read_network)


@router.put("/network")
def write_network(
    request: Request,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Apply a candidate Agent host network configuration."""
    client = _client(request)
    return _call(lambda: client.write_network(payload))


@router.post("/network/{transaction_id}/confirm")
def confirm_network(transaction_id: str, request: Request) -> dict[str, Any]:
    """Confirm a pending Agent host network configuration."""
    client = _client(request)
    return _call(lambda: client.confirm_network(transaction_id))


@router.post("/network/{transaction_id}/rollback")
def rollback_network(transaction_id: str, request: Request) -> dict[str, Any]:
    """Restore the previous Agent host network configuration."""
    client = _client(request)
    return _call(lambda: client.rollback_network(transaction_id))


@router.get("/plugins")
def read_plugins(request: Request) -> dict[str, Any]:
    """Read plugins registered by Agent."""
    client = _client(request)
    return _call(client.read_plugins)


@router.get("/plugins/{identifier}")
def read_plugin(
    identifier: str,
    request: Request,
) -> dict[str, Any]:
    """Read one plugin configuration and runtime state."""
    client = _client(request)
    return _call(
        lambda: client.read_plugin(identifier),
    )


@router.put("/plugins/{identifier}")
def write_plugin(
    identifier: str,
    request: Request,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Apply one plugin configuration through Agent."""
    client = _client(request)
    return _call(
        lambda: client.write_plugin(identifier, payload),
    )


@router.post("/plugins/{identifier}/test")
def test_plugin(
    identifier: str,
    request: Request,
) -> dict[str, Any]:
    """Execute one immediate plugin capability test."""
    client = _client(request)
    return _call(
        lambda: client.test_plugin(identifier),
    )


@router.post("/plugins/backup/icloud/connect")
def connect_backup_icloud(
    request: Request,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Start or complete the rclone iCloud authentication flow."""
    client = _client(request)
    return _call(lambda: client.connect_backup_icloud(payload))


@router.post("/plugins/backup/targets/{target_id}/run")
def run_backup(target_id: str, request: Request) -> dict[str, Any]:
    """Start one configured HAOS backup without waiting for completion."""
    client = _client(request)
    return _call(lambda: client.run_backup(target_id))


@router.get("/workers/pairings")
def read_worker_pairings(request: Request) -> dict[str, Any]:
    """List Katsuyu pairing requests through Agent's administration contract."""
    client = _client(request)
    return _call(client.read_worker_pairings)


@router.get("/workers")
def read_workers(request: Request) -> dict[str, Any]:
    """Expose Agent-owned Katsuyu availability without duplicating state."""
    client = _client(request)
    return _call(client.read_workers)


@router.get("/workers/wake-on-lan")
def read_wake_on_lan(request: Request) -> dict[str, Any]:
    """Expose Agent's effective Wake-on-LAN policy without owning it in Vision."""
    client = _client(request)
    return _call(client.read_wake_on_lan)


@router.post("/workers/{worker_id}/wake")
def wake_worker(worker_id: str, request: Request) -> dict[str, Any]:
    """Ask Agent/Tsunade to send one explicit Wake-on-LAN test."""
    client = _client(request)
    return _call(lambda: client.wake_worker(worker_id))


@router.get("/companions/pairings")
def read_companion_pairings(request: Request) -> dict[str, Any]:
    """List Shizune pairing requests through Agent's control contract."""
    client = _client(request)
    return _call(client.read_companion_pairings)


@router.get("/companions")
def read_companions(request: Request) -> dict[str, Any]:
    """List companion sessions without duplicating credentials in Vision."""
    client = _client(request)
    return _call(client.read_companions)


@router.get("/tsunade/incidents")
def read_tsunade_incidents(
    request: Request,
    state: str = Query(default="all", pattern="^(active|resolved|all)$"),
) -> dict[str, Any]:
    """Expose Agent-owned incidents without duplicating their state in Vision."""
    client = _client(request)
    return _call(lambda: client.read_tsunade_incidents(state))


@router.post("/tsunade/incidents/logs/check")
def request_tsunade_log_check(request: Request) -> dict[str, Any]:
    """Request the deterministic log control owned by Agent/Tsunade."""
    client = _client(request)
    return _call(client.request_tsunade_log_check)


@router.get("/tsunade/incidents/logs")
def read_tsunade_log_policy(request: Request) -> dict[str, Any]:
    """Read Agent-owned scheduled log-control policy."""
    client = _client(request)
    return _call(client.read_tsunade_log_policy)


@router.put("/tsunade/incidents/logs")
def write_tsunade_log_policy(
    payload: dict[str, Any],
    request: Request,
) -> dict[str, Any]:
    """Apply Agent-owned scheduled log-control policy."""
    client = _client(request)
    return _call(lambda: client.write_tsunade_log_policy(payload))


@router.post("/tsunade/incidents/{incident_id}/manual-resolution")
def declare_manual_resolution(
    incident_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Record a manual action; Agent never executes its description."""
    client = _client(request)
    return _call(lambda: client.declare_manual_resolution(incident_id, payload))


@router.get("/tsunade/experiences")
def read_experiences(request: Request) -> dict[str, Any]:
    """List Tsunade's known repairs."""
    client = _client(request)
    return _call(client.read_experiences)


@router.get("/tsunade/history")
def search_incident_history(
    request: Request,
    equipment_id: str | None = None,
    capability_id: str | None = None,
    since: str | None = None,
    until: str | None = None,
    outcome: str | None = None,
    limit: int = 200,
) -> dict[str, Any]:
    """Past and open incidents, filtered; the Agent takes the filters as a body."""
    client = _client(request)
    payload: dict[str, Any] = {
        key: value
        for key, value in {
            "equipment_id": equipment_id,
            "capability_id": capability_id,
            "since": since,
            "until": until,
            "outcome": outcome,
        }.items()
        if value
    }
    payload["limit"] = limit
    return _call(lambda: client.search_incident_history(payload))


@router.get("/tsunade/timeline")
def read_incident_timeline(request: Request) -> dict[str, Any]:
    """Incidents and executed repairs of the last 30 days."""
    client = _client(request)
    return _call(client.read_incident_timeline)


@router.get("/tsunade/equipment/{equipment_id}/history")
def read_equipment_history(request: Request, equipment_id: str) -> dict[str, Any]:
    """One equipment's incidents, repairs and known repairs."""
    client = _client(request)
    return _call(lambda: client.read_equipment_history(equipment_id))


@router.get("/tsunade/incidents/{incident_id}/similar")
def read_similar_incidents(request: Request, incident_id: str) -> dict[str, Any]:
    """Past incidents alike this one, and what resolved them."""
    client = _client(request)
    return _call(lambda: client.read_similar_incidents(incident_id))


@router.get("/tsunade/incidents/{incident_id}/older")
def list_older_incidents(request: Request, incident_id: str) -> dict[str, Any]:
    """Resolved incidents older than this one, a page at a time."""
    client = _client(request)
    return _call(lambda: client.list_older_incidents(incident_id))


@router.get("/agent/vitals")
def read_agent_vitals(request: Request) -> dict[str, Any]:
    """The Agent's own detail for the Ohana view."""
    client = _client(request)
    return _call(client.read_agent_vitals)


@router.get("/agent/system-updates")
def read_system_updates(request: Request) -> dict[str, Any]:
    """Pending package updates of INFRA-01 for the system update view."""
    client = _client(request)
    return _call(client.read_system_updates)


@router.get("/agent/diagnostics/memory")
def read_memory_diagnostics(request: Request) -> dict[str, Any]:
    """Where the Agent process keeps its memory (census and allocation growth)."""
    client = _client(request)
    return _call(client.read_memory_diagnostics)


@router.post("/agent/diagnostics/memory/trace")
def control_memory_trace(request: Request, payload: dict[str, Any]) -> dict[str, Any]:
    """Start or stop the Agent's allocation trace while diagnosing a leak."""
    client = _client(request)
    return _call(lambda: client.control_memory_trace(str(payload.get("action", ""))))


@router.post("/agent/system-updates/refresh")
def request_system_refresh(request: Request) -> dict[str, Any]:
    """Refresh the package lists of INFRA-01 (apt-get update)."""
    client = _client(request)
    return _call(lambda: client.request_system_update("refresh"))


@router.post("/agent/system-updates/apply")
def request_system_upgrade(request: Request) -> dict[str, Any]:
    """Apply the pending upgrades once the owner confirmed in the view."""
    client = _client(request)
    return _call(lambda: client.request_system_update("apply"))


@router.post("/agent/system-updates/reboot")
def request_system_reboot(request: Request) -> dict[str, Any]:
    """Restart INFRA-01 once the owner confirmed in the view; the Agent checks
    that a restart is really required."""
    client = _client(request)
    return _call(lambda: client.request_system_update("reboot"))


@router.get("/tsunade/preventive")
def read_preventive(request: Request) -> dict[str, Any]:
    """Tsunade's preventive synthesis: drifts to watch, never repairs."""
    client = _client(request)
    return _call(client.read_preventive)


@router.get("/tsunade/backups/restore-tests")
def read_restore_tests(request: Request) -> dict[str, Any]:
    """Which backups were really restored, and when."""
    client = _client(request)
    return _call(client.read_restore_tests)


@router.post("/tsunade/backups/archives/verify")
def request_archive_check(request: Request, payload: dict[str, Any]) -> dict[str, Any]:
    """Verify the latest published archive of one target, or of all of them."""
    client = _client(request)
    return _call(lambda: client.request_archive_check(payload))


@router.post("/tsunade/backups/restore-tests")
def declare_restore_test(request: Request, payload: dict[str, Any]) -> dict[str, Any]:
    """Record the outcome of a restoration performed by the owner."""
    client = _client(request)
    return _call(lambda: client.declare_restore_test(payload))


@router.post("/tsunade/preventive/mute")
def mute_preventive(request: Request, payload: dict[str, Any]) -> dict[str, Any]:
    """Fewer useless alerts: one drift set aside, still shown."""
    client = _client(request)
    return _call(lambda: client.mute_preventive(payload))


@router.post("/tsunade/preventive/unmute")
def unmute_preventive(request: Request, payload: dict[str, Any]) -> dict[str, Any]:
    client = _client(request)
    return _call(lambda: client.unmute_preventive(payload))


@router.post("/tsunade/preventive/backfill")
def request_preventive_backfill(request: Request) -> dict[str, Any]:
    """Queue the Katsuyu history backfill; it never touches Konoha."""
    client = _client(request)
    return _call(client.request_preventive_backfill)


@router.post("/tsunade/experiences/{experience_id}/state")
def set_experience_state(
    experience_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Disable, retire or reactivate one known repair."""
    client = _client(request)
    return _call(lambda: client.set_experience_state(experience_id, payload))


@router.get("/tsunade/incidents/logs/accepted")
def read_accepted_log_signatures(request: Request) -> dict[str, Any]:
    """List log anomalies accepted as known noise."""
    client = _client(request)
    return _call(client.read_accepted_log_signatures)


@router.post("/tsunade/incidents/logs/accepted")
def accept_log_signature(payload: dict[str, Any], request: Request) -> dict[str, Any]:
    """Accept one log anomaly as known noise in Tsunade."""
    client = _client(request)
    return _call(lambda: client.accept_log_signature(payload))


@router.post("/tsunade/incidents/logs/accepted/revoke")
def revoke_log_signature(payload: dict[str, Any], request: Request) -> dict[str, Any]:
    """Count one accepted log anomaly again."""
    client = _client(request)
    return _call(lambda: client.revoke_log_signature(payload))


@router.get("/tsunade/repairs/statistics")
def read_repair_statistics(request: Request) -> dict[str, Any]:
    """Expose the Agent's detailed repair statistics and ranking."""
    client = _client(request)
    return _call(client.read_repair_statistics)


@router.post("/tsunade/incidents/logs/accepted-components")
def accept_log_component(payload: dict[str, Any], request: Request) -> dict[str, Any]:
    """Accept the non-critical anomalies of one log component as known noise."""
    client = _client(request)
    return _call(lambda: client.accept_log_component(payload))


@router.post("/tsunade/incidents/logs/accepted-components/revoke")
def revoke_log_component(payload: dict[str, Any], request: Request) -> dict[str, Any]:
    """Count one accepted log component again."""
    client = _client(request)
    return _call(lambda: client.revoke_log_component(payload))


@router.get("/tsunade/incidents/{incident_id}")
def read_tsunade_incident(incident_id: str, request: Request) -> dict[str, Any]:
    """Expose one incident evolution through the existing administration proxy."""
    client = _client(request)
    return _call(lambda: client.read_tsunade_incident(incident_id))


@router.post("/tsunade/incidents/{incident_id}/diagnose")
def diagnose_tsunade_incident(incident_id: str, request: Request) -> dict[str, Any]:
    """Request expertise through Agent; Vision never executes an operation."""
    client = _client(request)
    return _call(lambda: client.diagnose_tsunade_incident(incident_id))


@router.get("/jobs/{job_id}")
def read_job(job_id: str, request: Request) -> dict[str, Any]:
    """Follow one Agent-owned distributed job without duplicating its state."""
    client = _client(request)
    return _call(lambda: client.read_job(job_id))


@router.post("/tsunade/incidents/{incident_id}/logs/investigate")
def request_tsunade_log_investigation(
    incident_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Forward an explicit bounded authorization; Vision executes nothing."""
    client = _client(request)
    return _call(lambda: client.request_tsunade_log_investigation(incident_id, payload))


@router.post("/tsunade/incidents/{incident_id}/logs/investigate/extend")
def extend_tsunade_log_investigation(
    incident_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Forward the explicit 24-hour authorization; Vision executes nothing."""
    client = _client(request)
    return _call(lambda: client.extend_tsunade_log_investigation(incident_id, payload))


@router.post("/tsunade/incidents/{incident_id}/repairs")
def propose_tsunade_repair(
    incident_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Forward a proposal only; Vision cannot execute it."""
    client = _client(request)
    return _call(lambda: client.propose_tsunade_repair(incident_id, payload))


@router.post("/tsunade/incidents/{incident_id}/repairs/authorize")
def authorize_tsunade_repair(
    incident_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Record Vision as the explicit authorization source through Agent."""
    client = _client(request)
    return _call(lambda: client.authorize_tsunade_repair(incident_id, payload))


@router.post("/tsunade/incidents/{incident_id}/repairs/refuse")
def refuse_tsunade_repair(
    incident_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Record a final refusal; Agent never executes a refused proposal."""
    client = _client(request)
    return _call(lambda: client.refuse_tsunade_repair(incident_id, payload))


@router.post("/tsunade/incidents/{incident_id}/repairs/defer")
def defer_tsunade_repair(
    incident_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Keep a proposal pending for a bounded delay through Agent."""
    client = _client(request)
    return _call(lambda: client.defer_tsunade_repair(incident_id, payload))


@router.post("/tsunade/incidents/{incident_id}/experience")
def confirm_tsunade_experience(
    incident_id: str, payload: dict[str, Any], request: Request
) -> dict[str, Any]:
    """Confirm a known repair without storing Tsunade state in Vision."""
    client = _client(request)
    return _call(lambda: client.confirm_tsunade_experience(incident_id, payload))


@router.post("/workers/pairings/{pairing_id}/approve")
def approve_worker_pairing(pairing_id: str, request: Request) -> dict[str, Any]:
    """Approve a Katsuyu installer after comparing its verification code."""
    client = _client(request)
    return _call(lambda: client.approve_worker_pairing(pairing_id))


@router.post("/workers/pairings/{pairing_id}/reject")
def reject_worker_pairing(pairing_id: str, request: Request) -> dict[str, Any]:
    """Reject an unrecognized Katsuyu installer request."""
    client = _client(request)
    return _call(lambda: client.reject_worker_pairing(pairing_id))


@router.post("/companions/pairings/{pairing_id}/approve")
def approve_companion_pairing(pairing_id: str, request: Request) -> dict[str, Any]:
    client = _client(request)
    return _call(lambda: client.approve_companion_pairing(pairing_id))


@router.post("/companions/pairings/{pairing_id}/reject")
def reject_companion_pairing(pairing_id: str, request: Request) -> dict[str, Any]:
    client = _client(request)
    return _call(lambda: client.reject_companion_pairing(pairing_id))


@router.post("/companions/{device_id}/revoke")
def revoke_companion(device_id: str, request: Request) -> dict[str, Any]:
    client = _client(request)
    return _call(lambda: client.revoke_companion(device_id))


@router.get("/infrastructure")
def read_infrastructure(request: Request) -> dict[str, Any]:
    """Read Agent's infrastructure source of truth."""
    client = _client(request)
    return _call(client.read_infrastructure)


@router.put("/infrastructure")
def write_infrastructure(
    request: Request,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Validate and apply infrastructure configuration through Agent."""
    client = _client(request)
    return _call(
        lambda: client.write_infrastructure(payload),
    )
