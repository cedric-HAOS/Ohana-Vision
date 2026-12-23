"use strict";

import {API} from "./api.js";

/**
 * Return to the view asked for, never to an address read from the link.
 *
 * @param {string} hash
 * @returns {string}
 */
export function destinationAfterLogin(hash) {
    return /^#[a-z0-9-]+$/i.test(hash) ? `/ui/${hash}` : "/ui/";
}

/** Show « Se déconnecter » when Vision asks for a password. */
export async function initializeSession() {
    const button = document.querySelector("#session-logout");
    if (!button) {
        return;
    }
    try {
        const session = await (await fetch(API.session)).json();
        button.hidden = !session.required;
    } catch {
        return;
    }
    button.addEventListener("click", async () => {
        button.disabled = true;
        try {
            const response = await fetch(API.session, {method: "DELETE"});
            if (response.ok) {
                window.location.replace("/login");
                return;
            }
        } catch {
            // The session is still open: let the user try again.
        }
        button.disabled = false;
    });
}
