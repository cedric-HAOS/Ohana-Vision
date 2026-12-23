"use strict";

export const API = Object.freeze({
    version: "/api/version",
    session: "/api/session",
    shizuneVersion: "/shizune/version.json",
    runtime: "/api/runtime",
    runtimeVitals: "/api/runtime/vitals",
    observations: "/api/observations",
    hostHealth: "/api/host-health",
    incidents: "/api/incidents",
    tsunadeIncidents: "/api/administration/tsunade/incidents",
    tsunadeIncident: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}`,
    tsunadeDiagnose: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/diagnose`,
    tsunadeLogCheck: "/api/administration/tsunade/incidents/logs/check",
    tsunadeLogPolicy: "/api/administration/tsunade/incidents/logs",
    tsunadeManualResolution: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/manual-resolution`,
    tsunadeExperiences: "/api/administration/tsunade/experiences",
    tsunadePreventive: "/api/administration/tsunade/preventive",
    tsunadeRestoreTests: "/api/administration/tsunade/backups/restore-tests",
    tsunadeArchiveVerify: "/api/administration/tsunade/backups/archives/verify",
    agentVitals: "/api/administration/agent/vitals",
    systemUpdates: "/api/administration/agent/system-updates",
    systemUpdatesRefresh: "/api/administration/agent/system-updates/refresh",
    systemUpdatesApply: "/api/administration/agent/system-updates/apply",
    systemUpdatesReboot: "/api/administration/agent/system-updates/reboot",
    tsunadeHistory: "/api/administration/tsunade/history",
    tsunadeTimeline: "/api/administration/tsunade/timeline",
    tsunadeEquipmentHistory: (equipmentId) =>
        `/api/administration/tsunade/equipment/${encodeURIComponent(equipmentId)}/history`,
    tsunadeSimilarIncidents: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/similar`,
    tsunadeOlderIncidents: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/older`,
    tsunadePreventiveBackfill: "/api/administration/tsunade/preventive/backfill",
    tsunadePreventiveMute: "/api/administration/tsunade/preventive/mute",
    tsunadePreventiveUnmute: "/api/administration/tsunade/preventive/unmute",
    tsunadeExperienceState: (experienceId) =>
        `/api/administration/tsunade/experiences/${encodeURIComponent(experienceId)}/state`,
    tsunadeAcceptedLogs: "/api/administration/tsunade/incidents/logs/accepted",
    tsunadeRevokeLog:
        "/api/administration/tsunade/incidents/logs/accepted/revoke",
    tsunadeRepairStatistics: "/api/administration/tsunade/repairs/statistics",
    tsunadeAcceptLogComponent:
        "/api/administration/tsunade/incidents/logs/accepted-components",
    tsunadeRevokeLogComponent:
        "/api/administration/tsunade/incidents/logs/accepted-components/revoke",
    administrationJob: (jobId) =>
        `/api/administration/jobs/${encodeURIComponent(jobId)}`,
    tsunadeLogInvestigate: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/logs/investigate`,
    tsunadeLogInvestigateExtend: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/logs/investigate/extend`,
    tsunadeRepair: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/repairs`,
    tsunadeRepairAuthorize: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/repairs/authorize`,
    tsunadeRepairRefuse: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/repairs/refuse`,
    tsunadeRepairDefer: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/repairs/defer`,
    tsunadeExperience: (incidentId) =>
        `/api/administration/tsunade/incidents/${encodeURIComponent(incidentId)}/experience`,
    incidentAcknowledge(incidentId) {
        return `${this.incidents}/${encodeURIComponent(incidentId)}/acknowledge`;
    },
    incidentSilence(incidentId) {
        return `${this.incidents}/${encodeURIComponent(incidentId)}/silence`;
    },
    timeline: "/api/timeline",
    topology: "/api/topology",
    administrationCapabilities:
        "/api/administration/capabilities",
    administrationDHCP:
        "/api/administration/dhcp",
    administrationAdGuardSync: "/api/administration/adguard-sync",
    administrationNetwork:
        "/api/administration/network",
    administrationNetworkConfirm(transactionId) {
        return `${this.administrationNetwork}/${encodeURIComponent(transactionId)}/confirm`;
    },
    administrationNetworkRollback(transactionId) {
        return `${this.administrationNetwork}/${encodeURIComponent(transactionId)}/rollback`;
    },
    administrationInfrastructure:
        "/api/administration/infrastructure",
    administrationPlugins:
        "/api/administration/plugins",
    administrationPlugin(identifier) {
        return `/api/administration/plugins/${encodeURIComponent(identifier)}`;
    },
    administrationPluginTest(identifier) {
        return `${this.administrationPlugin(identifier)}/test`;
    },
    administrationBackupICloudConnect:
        "/api/administration/plugins/backup/icloud/connect",
    administrationBackupRun(targetId) {
        return `/api/administration/plugins/backup/targets/${encodeURIComponent(targetId)}/run`;
    },
    administrationWorkerPairings:
        "/api/administration/workers/pairings",
    administrationWorkers:
        "/api/administration/workers",
    administrationWakeOnLan:
        "/api/administration/workers/wake-on-lan",
    administrationWorkerWake(workerId) {
        return `${this.administrationWorkers}/${encodeURIComponent(workerId)}/wake`;
    },
    administrationWorkerPairingAction(pairingId, action) {
        return `${this.administrationWorkerPairings}/${encodeURIComponent(pairingId)}/${action}`;
    },
    administrationCompanionPairings:
        "/api/administration/companions/pairings",
    administrationCompanions:
        "/api/administration/companions",
    administrationCompanionPairingAction(pairingId, action) {
        return `${this.administrationCompanionPairings}/${encodeURIComponent(pairingId)}/${action}`;
    },
    administrationCompanionRevoke(deviceId) {
        return `${this.administrationCompanions}/${encodeURIComponent(deviceId)}/revoke`;
    },
});

/**
 * Fetch a JSON document from the Ohana-Vision backend.
 *
 * @param {string} url
 * @returns {Promise<unknown>}
 */
export async function fetchJson(url) {
    return requestJson(
        url,
        {
            method: "GET",
        },
    );
}

/**
 * Send and receive a JSON document.
 *
 * @param {string} url
 * @param {RequestInit} options
 * @returns {Promise<unknown>}
 */
export async function requestJson(
    url,
    options = {},
) {
    const response = await fetch(url, {
        ...options,
        headers: {
            Accept: "application/json",
            ...(
                options.body
                    ? {
                        "Content-Type":
                            "application/json",
                    }
                    : {}
            ),
            ...(options.headers ?? {}),
        },
    });

    if (response.headers?.get("X-Ohana-Login") === "required") {
        // The hash keeps the view to come back to.
        window.location.assign(`/login${window.location.hash}`);
    }

    if (!response.ok) {
        let detail =
            `${response.status} ${response.statusText}`;

        try {
            const payload = await response.json();

            if (
                payload
                && typeof payload === "object"
                && "detail" in payload
                && payload.detail
            ) {
                detail = String(payload.detail);
            }
        } catch {
            // Keep the generic HTTP error message.
        }

        throw new Error(detail);
    }

    return response.json();
}
