/**
 * Presentation layer: CLI user interface.
 * This is the ONLY place with console.log() and prompt().
 * @module presentation
 */

import promptSync from "prompt-sync";
import { SchedulerService } from "./business.js";

const prompt = promptSync({ sigint: true });

const service = new SchedulerService({
  employeesPath: "./employees.json",
  shiftsPath: "./shifts.json",
  assignmentsPath: "./assignments.json",
  configPath: "./config.json",
});

/** Displays the main menu options */
function showMenu() {
  console.log("1) Show all employees");
  console.log("2) Show all shifts");
  console.log("3) Add new employee");
  console.log("4) Assign employee to shift");
  console.log("5) View employee schedule");
  console.log("6) Exit");
}

/**
 * Repeats a character n times.
 * @param {string} ch - Character to repeat
 * @param {number} n - Number of repetitions
 * @returns {string}
 */
function repeatChar(ch, n) {
  let out = "";
  for (let i = 0; i < n; i++) out += ch;
  return out;
}

/**
 * Right-pads string with spaces to reach desired width.
 * @param {any} str - Value to pad
 * @param {number} width - Target width
 * @returns {string}
 */
function padRight(str, width) {
  const s = String(str);
  if (s.length >= width) return s;
  return s + repeatChar(" ", width - s.length);
}

/**
 * Prints formatted table of employees.
 * @param {Object[]} employees
 */
function printEmployeesTable(employees) {
  if (!employees?.length) {
    console.log("No employees found.");
    return;
  }

  let maxNameLen = Math.max(...employees.map(e => String(e?.name ?? "").length), 19);
  const nameWidth = Math.max(maxNameLen, 19);

  console.log("");
  console.log("Employee ID " + padRight("Name", nameWidth) + " Phone");
  console.log("----------- " + repeatChar("-", nameWidth) + " ---------");

  for (const e of employees) {
    console.log(
      padRight(e?.employeeId ?? "", 11) + " " +
      padRight(e?.name ?? "", nameWidth) + " " +
      (e?.phone ?? "")
    );
  }
  console.log("");
}

/**
 * Prints formatted table of shifts.
 * @param {Object[]} shifts
 */
function printShiftsTable(shifts) {
  if (!shifts?.length) {
    console.log("No shifts found.");
    return;
  }

  let maxDateLen = Math.max(...shifts.map(s => String(s?.date ?? "").length), 10);
  const dateWidth = Math.max(maxDateLen, 10);

  console.log("");
  console.log("Shift ID " + padRight("Date", dateWidth) + " Start     End");
  console.log("-------- " + repeatChar("-", dateWidth) + " --------- ---------");

  for (const s of shifts) {
    console.log(
      padRight(s?.shiftId ?? "", 8) + " " +
      padRight(s?.date ?? "", dateWidth) + " " +
      padRight(s?.startTime ?? "", 9) + " " +
      (s?.endTime ?? "")
    );
  }
  console.log("");
}

/**
 * Prints an employee's assigned schedule in a readable table.
 * @param {Object} employee
 * @param {Object[]} shifts
 */
function printSchedule(employee, shifts) {
  console.log("");
  console.log(`Schedule for ${employee.employeeId} - ${employee.name} (${employee.phone})`);
  console.log("--------------------------------------------------");

  if (!shifts?.length) {
    console.log("No shifts assigned.");
    console.log("");
    return;
  }

  console.log(padRight("Date", 12) + padRight("Start", 8) + padRight("End", 8) + "Shift ID");
  console.log(repeatChar("-", 12) + repeatChar("-", 8) + repeatChar("-", 8) + "--------");

  for (const s of shifts) {
    console.log(
      padRight(s.date, 12) +
      padRight(s.startTime, 8) +
      padRight(s.endTime, 8) +
      (s.shiftId || "")
    );
  }
  console.log("");
}

/**
 * Handles menu selection and delegates to service layer.
 * @param {string} choice
 * @returns {Promise<boolean>} Whether to continue the menu loop
 */
async function menuChoice(choice) {
  if (choice === "1") {
    const employees = await service.listEmployees();
    printEmployeesTable(employees);
    return true;
  }

  if (choice === "2") {
    const shifts = await service.listShifts();
    printShiftsTable(shifts);
    return true;
  }

  if (choice === "3") {
    const name = prompt("Enter employee name: ");
    const phone = prompt("Enter phone number: ");

    const result = await service.addEmployee(name, phone);
    if (!result.ok) {
      if (result.reason === "name_empty") console.log("Name cannot be empty.");
      else if (result.reason === "phone_empty") console.log("Phone cannot be empty.");
      else console.log("Could not add employee.");
    } else {
      console.log(`Employee added. New ID: ${result.employeeId}`);
    }
    console.log("");
    return true;
  }

  if (choice === "4") {
    const employeeId = prompt("Enter employee ID: ").trim();
    const shiftId = prompt("Enter shift ID: ").trim();

    const result = await service.assignEmployeeToShift(employeeId, shiftId);

    if (!result.ok) {
      const messages = {
        employee_not_exist: "Employee does not exist",
        shift_not_exist: "Shift does not exist",
        daily_hours_exceeded: "Employee exceeds maximum daily hours",
        already_assigned: "Employee already assigned to shift"
      };
      console.log(messages[result.reason] || "Assignment was not possible");
    } else {
      console.log("Shift recorded.");
    }
    console.log("");
    return true;
  }

  if (choice === "5") {
    const employeeId = prompt("Enter employee ID: ").trim();

    const result = await service.getEmployeeSchedule(employeeId);
    if (!result.ok) {
      console.log("Employee does not exist");
      console.log("");
      return true;
    }

    printSchedule(result.employee, result.shifts);
    return true;
  }

  if (choice === "6") return false;

  console.log("Invalid choice. Please enter a number from 1 to 6.");
  console.log("");
  return true;
}

async function main() {
  while (true) {
    showMenu();
    const choice = prompt("What is your choice> ").trim();
    try {
      const keepGoing = await menuChoice(choice);
      if (!keepGoing) break;
    } catch (err) {
      console.log("Error: " + err.message);
      console.log("");
    }
  }
  console.log("Goodbye!");
}

main();