/**
 * Business logic layer: operations + rules.
 * NO console I/O and NO direct file access here.
 * @module business
 */

import { Persistence } from "./persistence.js";

const employeeIdRe = /^E\d{3}$/;        // Employee IDs must be in the format "E" followed by 3 digits (e.g. "E007")
const shiftIdRe = /^S\d{3}$/;           // Shift IDs must be in the format "S" followed by 3 digits (e.g. "S015")

/**
 * Pads a number to 3 digits with leading zeros (e.g. 7 → "007")
 * @param {number} n - Number to pad
 * @returns {string} Padded 3-digit string
 */
function pad3(n) {
  return String(n).padStart(3, "0");
}

/**
 * Computes shift duration in hours given start and end times in "HH:MM" format.
 * @param {string} startTime - Start time in "HH:MM" format
 * @param {string} endTime - End time in "HH:MM" format
 * @returns {number} Duration in hours (may include decimals, e.g. 7.5)
 */
function computeShiftDuration(startTime, endTime) {
  const [sh, sm] = startTime.split(":");
  const [eh, em] = endTime.split(":");

  const startMinutes = Number(sh) * 60 + Number(sm);
  const endMinutes = Number(eh) * 60 + Number(em);

  const diffMinutes = endMinutes - startMinutes;

  return diffMinutes / 60;
}

/**
 * Service layer class that coordinates employee-shift scheduling business rules.
 * Uses the Persistence layer for all data access.
 */
export class SchedulerService {
  /**
   * @param {Object} config - Configuration object with file paths
   * @param {string} config.employeesPath - Path to employees JSON file
   * @param {string} config.shiftsPath - Path to shifts JSON file
   * @param {string} config.assignmentsPath - Path to assignments JSON file
   * @param {string} config.configPath - Path to configuration JSON file
   */
  constructor({ employeesPath, shiftsPath, assignmentsPath, configPath }) {
    this.db = new Persistence({ employeesPath, shiftsPath, assignmentsPath, configPath });
  }

  /**
   * Retrieves all employees.
   * @returns {Promise<Object[]>} Array of employee objects (possibly empty)
   */
  async listEmployees() {
    return await this.db.listEmployees();
  }

  /**
   * Retrieves all shifts.
   * @returns {Promise<Object[]>} Array of shift objects (possibly empty)
   */
  async listShifts() {
    return await this.db.listShifts();
  }

  /**
   * Adds a new employee and generates the next available employee ID.
   * @param {string} name - Employee's full name
   * @param {string} phone - Employee's phone number
   * @returns {Promise<{ok: boolean, employeeId?: string, reason?: string}>}
   *   Success: { ok: true, employeeId: string }
   *   Failure: { ok: false, reason: string }
   */
  async addEmployee(name, phone) {
    if (typeof name !== "string" || name.trim().length === 0) {
      return { ok: false, reason: "name_empty" };
    }
    if (typeof phone !== "string" || phone.trim().length === 0) {
      return { ok: false, reason: "phone_empty" };
    }

    const maxNum = await this.db.getMaxEmployeeNumber();
    const nextId = "E" + pad3(maxNum + 1);

    await this.db.insertEmployee({
      employeeId: nextId,
      name: name.trim(),
      phone: phone.trim(),
    });

    return { ok: true, employeeId: nextId };
  }

  /**
   * Assigns an employee to a shift, enforcing business rules:
   * - employee and shift must exist
   * - assignment must not already exist
   * - daily hours limit must not be exceeded
   * @param {string} employeeId - Format: E followed by 3 digits
   * @param {string} shiftId - Format: S followed by 3 digits
   * @returns {Promise<{ok: boolean, reason?: string}>}
   *   Success: { ok: true }
   *   Failure: { ok: false, reason: string }
   */
  async assignEmployeeToShift(employeeId, shiftId) {
    if (!employeeIdRe.test(employeeId)) return { ok: false, reason: "employee_not_exist" };
    if (!shiftIdRe.test(shiftId)) return { ok: false, reason: "shift_not_exist" };

    const emp = await this.db.findEmployeeById(employeeId);
    if (!emp) return { ok: false, reason: "employee_not_exist" };

    const shift = await this.db.findShiftById(shiftId);
    if (!shift) return { ok: false, reason: "shift_not_exist" };

    const exists = await this.db.assignmentExists(employeeId, shiftId);
    if (exists) return { ok: false, reason: "already_assigned" };

    const maxDailyHours = await this.db.getMaxDailyHours();
    const existingShifts = await this.db.listShiftsForEmployee(employeeId);

    let hoursToday = 0;
    for (const s of existingShifts) {
      if (s.date === shift.date) {
        hoursToday += computeShiftDuration(s.startTime, s.endTime);
      }
    }

    const newShiftHours = computeShiftDuration(shift.startTime, shift.endTime);
    const totalIfAssigned = hoursToday + newShiftHours;

    if (totalIfAssigned > maxDailyHours) {
      return { ok: false, reason: "daily_hours_exceeded" };
    }

    await this.db.insertAssignment(employeeId, shiftId);
    return { ok: true };
  }

  /**
   * Retrieves the schedule for a given employee, including sorted assigned shifts.
   * @param {string} employeeId - Format: E followed by 3 digits
   * @returns {Promise<{
   *   ok: boolean,
   *   employee?: Object,
   *   shifts?: Object[],
   *   reason?: string
   * }>}
   */
  async getEmployeeSchedule(employeeId) {
    if (!employeeIdRe.test(employeeId)) return { ok: false, reason: "employee_not_exist" };

    const emp = await this.db.findEmployeeById(employeeId);
    if (!emp) return { ok: false, reason: "employee_not_exist" };

    let shifts = await this.db.listShiftsForEmployee(employeeId);

    // Bubble sort by date + start time (stable and simple for small datasets)
    let swapped;
    do {
      swapped = false;
      for (let i = 0; i < shifts.length - 1; i++) {
        const a = shifts[i];
        const b = shifts[i + 1];
        const keyA = a.date + " " + a.startTime;
        const keyB = b.date + " " + b.startTime;
        if (keyA > keyB) {
          [shifts[i], shifts[i + 1]] = [shifts[i + 1], shifts[i]];
          swapped = true;
        }
      }
    } while (swapped);

    return { ok: true, employee: emp, shifts };
  }
}