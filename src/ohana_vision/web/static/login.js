"use strict";

import {API} from "./api.js";
import {destinationAfterLogin} from "./session.js";

const form = document.querySelector("#login-form");
const password = document.querySelector("#login-password");
const message = document.querySelector("#login-message");
const submit = document.querySelector("#login-submit");

const enter = () => window.location.replace(
    destinationAfterLogin(window.location.hash),
);

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    message.textContent = "";
    try {
        const response = await fetch(API.session, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({password: password.value}),
        });
        if (response.ok) {
            enter();
            return;
        }
        const payload = await response.json().catch(() => ({}));
        message.textContent = typeof payload.detail === "string"
            ? payload.detail
            : "Connexion impossible.";
        password.select();
    } catch {
        message.textContent = "Vision ne répond pas.";
    }
    submit.disabled = false;
});

fetch(API.session)
    .then((response) => response.json())
    .then((session) => {
        if (!session.required) {
            enter();
        } else if (!session.password_defined) {
            message.textContent = "Aucun mot de passe n'est défini : lancez "
                + "« sudo ohana vision-access » sur INFRA-01.";
        }
    })
    .catch(() => {});
