"use strict";

import {
    ApplicationController,
} from "./application.js";
import {initializeSession} from "./session.js";

const application =
    new ApplicationController();

application.initialize();
void initializeSession();