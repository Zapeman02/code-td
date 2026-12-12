import { loadPyodide } from "pyodide";
import type { PyodideAPI } from "pyodide";
import { PyBrain } from "../../src/brain/pyBrain";

let pyodide: Promise<PyodideAPI> | undefined;

export async function loadTestBrain(): Promise<PyBrain> {
  pyodide ??= loadPyodide();
  return new PyBrain(await pyodide);
}
