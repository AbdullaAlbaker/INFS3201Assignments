/**
 * Presentation layer: CLI UI.
 * This is the ONLY place with console.log() and prompt().
 */
import promptSync from "prompt-sync";
import { SchedulerService } from "./business.js";

const prompt = promptSync({ sigint: true });        // Allow Ctrl-C to exit

const service = new SchedulerService({              // Inject file paths into service layer which will pass to persistence layer
  employeesPath: "./employees.json",
  shiftsPath: "./shifts.json",
  assignmentsPath: "./assignments.json",
  configPath: "./config.json",
});

function showMenu() {                   // Display the menu options
  console.log("1) Show all employees");
  console.log("2) Show all shifts");
  console.log("3) Add new employee");
  console.log("4) Assign employee to shift");
  console.log("5) View employee schedule");
  console.log("6) Exit");
}

function repeatChar(ch, n) {        // Return a string with the character ch repeated n times.
  let out = "";
  for (let i = 0; i < n; i++) out += ch;
  return out;
}

function padRight(str, width) {     // pad right with spaces to the given width unless string is longer in which case just return the string.
  const s = String(str);
  if (s.length >= width) return s;
  return s + repeatChar(" ", width - s.length);
}

function printEmployeesTable(employees) {           // Print a table of employees with columns for employee ID, name, and phone number.
  if (!employees || employees.length === 0) {
    console.log("No employees found.");
    return;
  }

  let maxNameLen = 0;
  for (let i = 0; i < employees.length; i++) {
    const e = employees[i];
    const name = e && e.name != null ? String(e.name) : "";
    if (name.length > maxNameLen) maxNameLen = name.length;
  }
  let nameWidth = maxNameLen;
  if (nameWidth < 19) nameWidth = 19;

  console.log("");
  console.log("Employee ID " + padRight("Name", nameWidth) + " Phone");
  console.log("----------- " + repeatChar("-", nameWidth) + " ---------");

  for (let i = 0; i < employees.length; i++) {
    const e = employees[i];
    const id = e && e.employeeId != null ? e.employeeId : "";
    const name = e && e.name != null ? e.name : "";
    const phone = e && e.phone != null ? e.phone : "";
    console.log(padRight(id, 11) + " " + padRight(name, nameWidth) + " " + phone);
  }
  console.log("");
}

function printShiftsTable(shifts) {   // Print a table of shifts with columns for shift ID, date, start time, and end time.
  if (!shifts || shifts.length === 0) {
    console.log("No shifts found.");
    return;
  }

  // Determine widest date column (similar logic to employee name width)
  let maxDateLen = 0;
  for (let i = 0; i < shifts.length; i++) {
    const s = shifts[i];
    const date = s && s.date != null ? String(s.date) : "";
    if (date.length > maxDateLen) maxDateLen = date.length;
  }

  let dateWidth = maxDateLen;
  if (dateWidth < 10) dateWidth = 10; // minimum width for header alignment

  console.log("");
  console.log("Shift ID " + padRight("Date", dateWidth) + " Start     End");
  console.log("-------- " + repeatChar("-", dateWidth) + " --------- ---------");

  for (let i = 0; i < shifts.length; i++) {
    const s = shifts[i];
    const id = s && s.shiftId != null ? s.shiftId : "";
    const date = s && s.date != null ? s.date : "";
    const start = s && s.startTime != null ? s.startTime : "";
    const end = s && s.endTime != null ? s.endTime : "";

    console.log(
      padRight(id, 8) + " " +
      padRight(date, dateWidth) + " " +
      padRight(start, 9) + " " +
      end
    );
  }

  console.log("");
}

function printSchedule(employee, shifts) {      // Print the schedule for an employee, showing the employee's name and phone number,
                                                // and a table of their assigned shifts with columns for date, start time, end time, and shift ID.
  console.log("");
  console.log(`Schedule for ${employee.employeeId} - ${employee.name} (${employee.phone})`);
  console.log("--------------------------------------------------");

  if (!shifts || shifts.length === 0) {
    console.log("No shifts assigned.");
    console.log("");
    return;
  }

  console.log(padRight("Date", 12) + padRight("Start", 8) + padRight("End", 8) + "Shift ID");
  console.log(repeatChar("-", 12) + repeatChar("-", 8) + repeatChar("-", 8) + "--------");

  for (let i = 0; i < shifts.length; i++) {
    const s = shifts[i];
    console.log(
      padRight(s.date, 12) +
        padRight(s.startTime, 8) +
        padRight(s.endTime, 8) +
        (s.shiftId || "")
    );
  }
  console.log("");
}

async function menuChoice(choice) {           // Handle the user's menu choice by calling the appropriate service methods and printing results to the console.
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
      if (result.reason === "employee_not_exist") console.log("Employee does not exist");
      else if (result.reason === "shift_not_exist") console.log("Shift does not exist");
      else if (result.reason === "daily_hours_exceeded") console.log("Employee exceeds maximum daily hours");
      else if (result.reason === "already_assigned") console.log("Employee already assigned to shift");
      else console.log("Assignment was not possible");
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
