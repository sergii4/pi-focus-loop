import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { registerGate } from "./gate.js";
import { registerSteer } from "./steer.js";

export default function (pi: ExtensionAPI) {
  registerGate(pi);
  registerSteer(pi);
}
