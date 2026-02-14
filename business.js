/**
 * Business logic layer: operations + rules.
 * NO console I/O and NO direct file access here.
 */
import { Persistence } from "./persistence.js";

const employeeIdRe = /^E\d{3}$/;        // Employee IDs must be in the format "E" followed by 3 digits (e.g. "E007")
const shiftIdRe = /^S\d{3}$/;           // Shift IDs must be in the format "S" followed by 3 digits (e.g. "S015")

function pad3(n) {                      // Pad a number to 3 digits with leading zeros (e.g. 7 -> "007")
  return String(n).padStart(3, "0");
}

function computeShiftDuration(startTime, endTime) {       // Compute shift duration in hours given start and end times in HH:MM format (e.g. "09:30" to "17:00" -> 7.5 hours)
  // startTime/endTime format: HH:MM

  const [sh, sm] = startTime.split(":");
  const [eh, em] = endTime.split(":");

  const startMinutes = Number(sh) * 60 + Number(sm);
  const endMinutes = Number(eh) * 60 + Number(em);

  const diffMinutes = endMinutes - startMinutes;

  return diffMinutes / 60;
}

export class SchedulerService {                                 // service layer class that uses the persistence layer for data access
  constructor({ employeesPath, shiftsPath, assignmentsPath, configPath }) {
    this.db = new Persistence({ employeesPath, shiftsPath, assignmentsPath, configPath });      // inject file paths into persistence layer
  }

  async listEmployees() {           // returns array of employee objects (empty array if none)
    return await this.db.listEmployees();
  }

  async listShifts() {           // returns array of shift objects (empty array if none)
    return await this.db.listShifts();
  }

  async addEmployee(name, phone) {      // adds a new employee, returning the new employee ID (or reason for failure)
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

  async assignEmployeeToShift(employeeId, shiftId) {    // assigns employee to shift, returning true/false for success/failure (with reason for failure)
    // “Referential integrity” checks (existence)
    if (!employeeIdRe.test(employeeId)) return { ok: false, reason: "employee_not_exist" };
    if (!shiftIdRe.test(shiftId)) return { ok: false, reason: "shift_not_exist" };

    const emp = await this.db.findEmployeeById(employeeId);
    if (!emp) return { ok: false, reason: "employee_not_exist" };

    const shift = await this.db.findShiftById(shiftId);
    if (!shift) return { ok: false, reason: "shift_not_exist" };

    // Composite key rule (employeeId + shiftId unique)
    const exists = await this.db.assignmentExists(employeeId, shiftId);
    if (exists) return { ok: false, reason: "already_assigned" };

        // ----- DAILY HOURS CHECK -----

    const maxDailyHours = await this.db.getMaxDailyHours();

    // get existing shifts for employee
    const existingShifts = await this.db.listShiftsForEmployee(employeeId);

    // calculate hours already scheduled on that same date
    let hoursToday = 0;

    for (let i = 0; i < existingShifts.length; i++) {
      const s = existingShifts[i];

      if (s.date === shift.date) {
        hoursToday += computeShiftDuration(s.startTime, s.endTime);
      }
    }

    // duration of the NEW shift
    const newShiftHours = computeShiftDuration(
      shift.startTime,
      shift.endTime
    );

    const totalIfAssigned = hoursToday + newShiftHours;

    if (totalIfAssigned > maxDailyHours) {
      return { ok: false, reason: "daily_hours_exceeded" };
    }

    await this.db.insertAssignment(employeeId, shiftId);
    return { ok: true };
  }

  async getEmployeeSchedule(employeeId) {       // returns { ok: true, employee: employeeObj, shifts: [shiftObj] } or { ok: false, reason: "employee_not_exist" }
    if (!employeeIdRe.test(employeeId)) return { ok: false, reason: "employee_not_exist" };

    const emp = await this.db.findEmployeeById(employeeId);
    if (!emp) return { ok: false, reason: "employee_not_exist" };

    const shifts = await this.db.listShiftsForEmployee(employeeId);

    // Sort shifts by date+startTime (business-layer formatting for output ordering)
    let swapped = true;
    while (swapped) {
      swapped = false;
      for (let i = 0; i < shifts.length - 1; i++) {
        const a = shifts[i];
        const b = shifts[i + 1];
        const keyA = a.date + " " + a.startTime;
        const keyB = b.date + " " + b.startTime;
        if (keyA > keyB) {
          const t = shifts[i];
          shifts[i] = shifts[i + 1];
          shifts[i + 1] = t;
          swapped = true;
        }
      }
    }

    return { ok: true, employee: emp, shifts: shifts };
  }
}
