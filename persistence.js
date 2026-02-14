/**
 * Persistence layer: file-based storage and query-style accessors.
 * NO console I/O here.
 * @module persistence
 */

import { readFile, writeFile } from "fs/promises";

/**
 * Manages reading and writing JSON data files for employees, shifts, assignments, and config.
 */
export class Persistence {
  /**
   * @param {Object} config - File paths configuration
   * @param {string} config.employeesPath
   * @param {string} config.shiftsPath
   * @param {string} config.assignmentsPath
   * @param {string} config.configPath
   */
  constructor({ employeesPath, shiftsPath, assignmentsPath, configPath }) {
    this.employeesPath = employeesPath;
    this.shiftsPath = shiftsPath;
    this.assignmentsPath = assignmentsPath;
    this.configPath = configPath;
  }

  /**
   * Reads a JSON array from the specified file.
   * @param {string} filePath
   * @returns {Promise<any[]>}
   * @throws {Error} If file doesn't contain a JSON array
   * @private
   */
  async readJsonArray(filePath) {
    const raw = await readFile(filePath, "utf-8");
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error(`${filePath} must contain a JSON array`);
    return data;
  }

  /**
   * Writes an array as formatted JSON to the specified file.
   * @param {string} filePath
   * @param {any[]} array
   * @throws {Error} If input is not an array
   * @private
   */
  async writeJsonArray(filePath, array) {
    if (!Array.isArray(array)) throw new Error(`write expected array for ${filePath}`);
    await writeFile(filePath, JSON.stringify(array, null, 2), "utf-8");
  }

  // ── Employees ──────────────────────────────────────────────────────────────

  /**
   * @returns {Promise<Object[]>} All employees
   */
  async listEmployees() {
    return await this.readJsonArray(this.employeesPath);
  }

  /**
   * @param {string} employeeId
   * @returns {Promise<Object|null>} Employee object or null
   */
  async findEmployeeById(employeeId) {
    const employees = await this.readJsonArray(this.employeesPath);
    return employees.find(e => e?.employeeId === employeeId) ?? null;
  }

  /**
   * Appends a new employee to the employees file.
   * @param {Object} employeeObj
   * @param {string} employeeObj.employeeId
   * @param {string} employeeObj.name
   * @param {string} employeeObj.phone
   */
  async insertEmployee(employeeObj) {
    const employees = await this.readJsonArray(this.employeesPath);
    employees.push(employeeObj);
    await this.writeJsonArray(this.employeesPath, employees);
  }

  /**
   * Determines the highest numeric part of existing employee IDs (E001 → 1, etc.)
   * @returns {Promise<number>} Maximum number found (0 if none)
   */
  async getMaxEmployeeNumber() {
    const employees = await this.readJsonArray(this.employeesPath);
    let maxNum = 0;

    for (const e of employees) {
      if (typeof e?.employeeId === "string" && e.employeeId.length === 4 && e.employeeId.startsWith("E")) {
        const n = Number(e.employeeId.substring(1));
        if (!Number.isNaN(n) && n > maxNum) maxNum = n;
      }
    }
    return maxNum;
  }

  // ── Shifts ─────────────────────────────────────────────────────────────────

  /**
   * @returns {Promise<Object[]>} All shifts
   */
  async listShifts() {
    return await this.readJsonArray(this.shiftsPath);
  }

  /**
   * @param {string} shiftId
   * @returns {Promise<Object|null>} Shift object or null
   */
  async findShiftById(shiftId) {
    const shifts = await this.readJsonArray(this.shiftsPath);
    return shifts.find(s => s?.shiftId === shiftId) ?? null;
  }

  // ── Assignments ────────────────────────────────────────────────────────────

  /**
   * Checks whether the employee is already assigned to the given shift.
   * @param {string} employeeId
   * @param {string} shiftId
   * @returns {Promise<boolean>}
   */
  async assignmentExists(employeeId, shiftId) {
    const assignments = await this.readJsonArray(this.assignmentsPath);
    return assignments.some(a => a?.employeeId === employeeId && a?.shiftId === shiftId);
  }

  /**
   * Creates a new assignment (employee ↔ shift).
   * @param {string} employeeId
   * @param {string} shiftId
   */
  async insertAssignment(employeeId, shiftId) {
    const assignments = await this.readJsonArray(this.assignmentsPath);
    assignments.push({ employeeId, shiftId });
    await this.writeJsonArray(this.assignmentsPath, assignments);
  }

  /**
   * Returns all shifts the employee is assigned to.
   * @param {string} employeeId
   * @returns {Promise<Object[]>} Array of shift objects
   */
  async listShiftsForEmployee(employeeId) {
    const assignments = await this.readJsonArray(this.assignmentsPath);
    const shifts = await this.readJsonArray(this.shiftsPath);

    const shiftMap = new Map(shifts.map(s => [s.shiftId, s]));

    return assignments
      .filter(a => a?.employeeId === employeeId)
      .map(a => shiftMap.get(a.shiftId))
      .filter(Boolean);
  }

  // ── Config ─────────────────────────────────────────────────────────────────

  /**
   * Reads the maximum allowed daily hours from config.json
   * @returns {Promise<number>}
   * @throws {Error} If maxDailyHours is missing or not a number
   */
  async getMaxDailyHours() {
    const raw = await readFile(this.configPath, "utf-8");
    const cfg = JSON.parse(raw);

    if (typeof cfg.maxDailyHours !== "number") {
      throw new Error("config.json missing maxDailyHours");
    }

    return cfg.maxDailyHours;
  }
}