/**
 * Persistence layer: file storage + query-style accessors.
 * NO console I/O here.
 */
import { readFile, writeFile } from "fs/promises";

export class Persistence {
  constructor({ employeesPath, shiftsPath, assignmentsPath, configPath }) {
    this.employeesPath = employeesPath;
    this.shiftsPath = shiftsPath;
    this.assignmentsPath = assignmentsPath;
    this.configPath = configPath;
  }

  async readJsonArray(filePath) {     // reads a JSON array from file
    const raw = await readFile(filePath, "utf-8");
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error(`${filePath} must contain a JSON array`);
    return data;
  }

  async writeJsonArray(filePath, array) {     // reads a JSON array from file
    if (!Array.isArray(array)) throw new Error(`write expected array for ${filePath}`);
    await writeFile(filePath, JSON.stringify(array, null, 2), "utf-8");
  }

  // -------- Employees --------
  async listEmployees() {                     // returns array of employee objects; empty array if none
    return await this.readJsonArray(this.employeesPath);
  }

  async findEmployeeById(employeeId) {       // returns array of employee objects; empty array if none
    const employees = await this.readJsonArray(this.employeesPath);
    for (let i = 0; i < employees.length; i++) {
      const e = employees[i];
      if (e && e.employeeId === employeeId) return e;
    }
    return null;
  }

  async insertEmployee(employeeObj) {       // returns array of employee objects; empty array if none
    const employees = await this.readJsonArray(this.employeesPath);
    employees[employees.length] = employeeObj;
    await this.writeJsonArray(this.employeesPath, employees);
  }

  async getMaxEmployeeNumber() {          // returns max employee number, this is used for Employee ID generation to ensure consitency and ID's being unique.
    const employees = await this.readJsonArray(this.employeesPath);
    let maxNum = 0;

    for (let i = 0; i < employees.length; i++) {
      const e = employees[i];
      if (e && typeof e.employeeId === "string" && e.employeeId.length === 4 && e.employeeId[0] === "E") {
        const n = Number(e.employeeId.substring(1));
        if (!Number.isNaN(n) && n > maxNum) maxNum = n;
      }
    }

    return maxNum;
  }

  // -------- Shifts --------

  async listShifts() {                     // returns array of shift objects; empty array if none
    return await this.readJsonArray(this.shiftsPath);
  }
  
  async findShiftById(shiftId) {        // returns shift object OR null
    const shifts = await this.readJsonArray(this.shiftsPath);
    for (let i = 0; i < shifts.length; i++) {
      const s = shifts[i];
      if (s && s.shiftId === shiftId) return s;
    }
    return null;
  }

  // -------- Assignments (bridge table) --------
  async assignmentExists(employeeId, shiftId) {       // returns true if that employee is already assigned to that shift
    const assignments = await this.readJsonArray(this.assignmentsPath);
    for (let i = 0; i < assignments.length; i++) {
      const a = assignments[i];
      if (a && a.employeeId === employeeId && a.shiftId === shiftId) return true;
    }
    return false;
  }

  async insertAssignment(employeeId, shiftId) {       // adds new assignment to file
    const assignments = await this.readJsonArray(this.assignmentsPath);
    assignments[assignments.length] = { employeeId, shiftId };
    await this.writeJsonArray(this.assignmentsPath, assignments);
  }

  async listShiftsForEmployee(employeeId) {           // returns array of shift objects for that employee; empty array if none
                                                     // Query-style join: only returns shifts for that employee
    const assignments = await this.readJsonArray(this.assignmentsPath);
    const shifts = await this.readJsonArray(this.shiftsPath);

    const result = [];
    for (let i = 0; i < assignments.length; i++) {
      const a = assignments[i];
      if (a && a.employeeId === employeeId) {
        let foundShift = null;
        for (let j = 0; j < shifts.length; j++) {
          const s = shifts[j];
          if (s && s.shiftId === a.shiftId) {
            foundShift = s;
            break;
          }
        }
        if (foundShift) result[result.length] = foundShift;
      }
    }
    return result;
  }

  // -------- Config --------
  async getMaxDailyHours() {      // returns max daily hours from config file for use in business layer validation.
    const raw = await readFile(this.configPath, "utf-8");
    const cfg = JSON.parse(raw);

    if (typeof cfg.maxDailyHours !== "number") {
    throw new Error("config.json missing maxDailyHours");
    }

    return cfg.maxDailyHours;
  }
}

