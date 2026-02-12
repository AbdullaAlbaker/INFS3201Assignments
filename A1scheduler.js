/**
 * Schedule management utilities and the ScheduleManager class.
 *
 * @module scheduler
 */
import { readJsonArray, writeJsonArray } from "./storage.js";

const employeeIdReggie = /^E\d{3}$/; // E followed by 3 digits
const shiftIdReggie = /^S\d{3}$/; // S followed by 3 digits
const dateReggie = /^\d{4}-\d{2}-\d{2}$/; // YYYY-MM-DD
const timeReggie = /^\d{2}:\d{2}$/; // HH:MM

/**
 * Pad a number to 3 digits with leading zeros.
 *
 * @param {number} n - The number to pad.
 * @returns {string} The zero-padded number as a string.
 */
function pad3(n) {
    return String(n).padStart(3, "0"); // e.g., 5 -> "005"
} 

/**
 * Validate a time string in HH:MM 24-hour format.
 *
 * @param {string} t - Time string to validate (HH:MM).
 * @returns {boolean} True if valid, false otherwise.
 */
function isValidTimeHHMM(t) {
    if (!timeReggie.test(t)) return false;
    const parts = t.split(":");
    if (parts.length !== 2) return false;
    const hh = Number(parts[0]);
    const mm = Number(parts[1]);
    if (Number.isNaN(hh) || Number.isNaN(mm)) return false;
    return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
} 

/**
 * Validate a date string in YYYY-MM-DD format and ensure it represents a real date.
 *
 * @param {string} d - Date string (YYYY-MM-DD).
 * @returns {boolean} True if valid and corresponds to a real date, false otherwise.
 */
function isValidDateYYYYMMDD(d) {
    if (!dateReggie.test(d)) return false;
    const dt = new Date(`${d}T00:00:00Z`);
    if (Number.isNaN(dt.getTime())) return false;
    return dt.toISOString().slice(0, 10) === d;
} 

/**
 * Manages employees, shifts and assignments stored in JSON files.
 *
 * @class ScheduleManager
 */
export class ScheduleManager {
    /**
     * Create a ScheduleManager.
     *
     * @param {{employeesPath: string, shiftsPath: string, assignmentsPath: string}} param0
     */
    constructor({ employeesPath, shiftsPath, assignmentsPath }) {
        this.employeesPath = employeesPath;
        this.shiftsPath = shiftsPath;
        this.assignmentsPath = assignmentsPath;
    } 

    /**
     * Load and validate employees, shifts and assignments from their JSON files.
     *
     * @returns {Promise<{employees: Array, shifts: Array, assignments: Array}>} The loaded and validated data.
     * @throws {Error} If validation fails or files are not arrays.
     */
    async loadAll() {
        const employees = await readJsonArray(this.employeesPath);
        const shifts = await readJsonArray(this.shiftsPath);
        const assignments = await readJsonArray(this.assignmentsPath);

        for (let i = 0; i < employees.length; i++) {
            const e = employees[i];
            if (!e || typeof e.employeeId !== "string" || !employeeIdReggie.test(e.employeeId)) {
                throw new Error(`Invalid employeeId at index ${i}`);
            }
            if (typeof e.name !== "string" || e.name.length === 0) {
                throw new Error(`Invalid employee name for ${e.employeeId}`);
            }
            if (typeof e.phone !== "string" || e.phone.length === 0) {
                throw new Error(`Invalid employee phone for ${e.employeeId}`);
            }
        }

        for (let i = 0; i < shifts.length; i++) {
            const s = shifts[i];
            if (!s || typeof s.shiftId !== "string" || !shiftIdReggie.test(s.shiftId)) {
                throw new Error(`Invalid shiftId at index ${i}`);
            }
            if (typeof s.date !== "string" || !isValidDateYYYYMMDD(s.date)) {
                throw new Error(`Invalid date for ${s.shiftId}`);
            }
            if (typeof s.startTime !== "string" || !isValidTimeHHMM(s.startTime)) {
                throw new Error(`Invalid startTime for ${s.shiftId}`);
            }
            if (typeof s.endTime !== "string" || !isValidTimeHHMM(s.endTime)) {
                throw new Error(`Invalid endTime for ${s.shiftId}`);
            }
        }

        for (let i = 0; i < assignments.length; i++) {
            const a = assignments[i];
            if (!a || typeof a.employeeId !== "string" || !employeeIdReggie.test(a.employeeId)) {
                throw new Error(`Invalid assignment employeeId at index ${i}`);
            }
            if (!a || typeof a.shiftId !== "string" || !shiftIdReggie.test(a.shiftId)) {
                throw new Error(`Invalid assignment shiftId at index ${i}`);
            }
        }

        return { employees, shifts, assignments };
    } 

    /**
     * Read and return the employees array from disk.
     *
     * @returns {Promise<Array>} The employees array.
     */
    async listEmployees() {
        const employees = await readJsonArray(this.employeesPath);
        return employees;
    } 

    /**
     * Add a new employee with a generated employeeId.
     *
     * @param {string} name - Employee name.
     * @param {string} phone - Employee phone number.
     * @returns {Promise<string>} The new employeeId.
     * @throws {Error} If inputs are invalid.
     */
    async addEmployee(name, phone) {
        if (typeof name !== "string" || name.trim().length === 0) {
            throw new Error("Name cannot be empty");
        }
        if (typeof phone !== "string" || phone.trim().length === 0) {
            throw new Error("Phone cannot be empty");
        }

        const employees = await readJsonArray(this.employeesPath);

        let maxNum = 0;
        for (let i = 0; i < employees.length; i++) {
            const e = employees[i];
            if (e && typeof e.employeeId === "string" && employeeIdReggie.test(e.employeeId)) {
                const n = Number(e.employeeId.substring(1));
                if (!Number.isNaN(n) && n > maxNum) maxNum = n;
            }
        }

        const nextId = "E" + pad3(maxNum + 1);

        employees[employees.length] = {
            employeeId: nextId,
            name: name.trim(),
            phone: phone.trim(),
        };

        await writeJsonArray(this.employeesPath, employees);
        return nextId;
    } 

    /**
     * Assign an employee to a shift.
     *
     * @param {string} employeeId - Employee ID (format E###).
     * @param {string} shiftId - Shift ID (format S###).
     * @returns {Promise<Object>} Resolves to an object like { ok: boolean, reason?: string }.
     */
    async assignEmployeeToShift(employeeId, shiftId) {
        if (!employeeIdReggie.test(employeeId)) return { ok: false, reason: "employee_not_exist" };
        if (!shiftIdReggie.test(shiftId)) return { ok: false, reason: "shift_not_exist" };

        const all = await this.loadAll();
        const employees = all.employees;
        const shifts = all.shifts;
        const assignments = all.assignments;

        let empExists = false;
        for (let i = 0; i < employees.length; i++) {
            if (employees[i].employeeId === employeeId) {
                empExists = true;
                break;
            }
        }
        if (!empExists) return { ok: false, reason: "employee_not_exist" };

        let shiftExists = false;
        for (let i = 0; i < shifts.length; i++) {
            if (shifts[i].shiftId === shiftId) {
                shiftExists = true;
                break;
            }
        }
        if (!shiftExists) return { ok: false, reason: "shift_not_exist" };

        let alreadyAssigned = false;
        for (let i = 0; i < assignments.length; i++) {
            const a = assignments[i];
            if (a.employeeId === employeeId && a.shiftId === shiftId) {
                alreadyAssigned = true;
                break;
            }
        }
        if (alreadyAssigned) return { ok: false, reason: "already_assigned" };

        assignments[assignments.length] = { employeeId: employeeId, shiftId: shiftId };
        await writeJsonArray(this.assignmentsPath, assignments);

        return { ok: true };
    } 

    /**
     * Get CSV rows for an employee's schedule.
     *
     * @param {string} employeeId - Employee ID.
     * @returns {Promise<{employee: object|null, rows: string[]}>}
     */
    async getEmployeeScheduleCsvRows(employeeId) {
        const all = await this.loadAll();
        const employees = all.employees;
        const shifts = all.shifts;
        const assignments = all.assignments;

        let employee = null;
        for (let i = 0; i < employees.length; i++) {
            if (employees[i].employeeId === employeeId) {
                employee = employees[i];
                break;
            }
        }

        if (employee === null) {
            return { employee: null, rows: [] };
        }

        const temp = [];
        for (let i = 0; i < assignments.length; i++) {
            const a = assignments[i];
            if (a.employeeId === employeeId) {
                let s = null;
                for (let j = 0; j < shifts.length; j++) {
                    if (shifts[j].shiftId === a.shiftId) {
                        s = shifts[j];
                        break;
                    }
                }
                if (s !== null) {
                    temp[temp.length] = s;
                }
            }
        }

        let swapped = true;
        while (swapped) {
            swapped = false;
            for (let i = 0; i < temp.length - 1; i++) {
                const a = temp[i];
                const b = temp[i + 1];
                const keyA = a.date + " " + a.startTime;
                const keyB = b.date + " " + b.startTime;
                if (keyA > keyB) {
                    const t = temp[i];
                    temp[i] = temp[i + 1];
                    temp[i + 1] = t;
                    swapped = true;
                }
            }
        }

        const rows = [];
        for (let i = 0; i < temp.length; i++) {
            const s = temp[i];
            rows[rows.length] = s.date + "," + s.startTime + "," + s.endTime;
        }

        return { employee: employee, rows: rows };
    }
}

