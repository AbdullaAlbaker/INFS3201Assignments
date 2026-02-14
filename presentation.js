/**
 * Presentation layer: CLI UI.
 * This is the ONLY place with console.log() and prompt().
 */
import promptSync from "prompt-sync";
import { SchedulerService } from "./business.js";

const prompt = promptSync({ sigint: true });        // Allow Ctrl-C to exit

const service = new SchedulerService({
  employeesPath: "./employees.json",
  shiftsPath: "./shifts.json",
  assignmentsPath: "./assignments.json",
});

function showMenu() {                   // Display the menu options
  console.log("1) Show all employees");
  console.log("2) Add new employee");
  console.log("3) Assign employee to shift");
  console.log("4) View employee schedule");
  console.log("5) Exit");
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

  if (choice === "3") {
    const employeeId = prompt("Enter employee ID: ").trim();
    const shiftId = prompt("Enter shift ID: ").trim();

    const result = await service.assignEmployeeToShift(employeeId, shiftId);

    if (!result.ok) {
      if (result.reason === "employee_not_exist") console.log("Employee does not exist");
      else if (result.reason === "shift_not_exist") console.log("Shift does not exist");
      else if (result.reason === "already_assigned") console.log("Employee already assigned to shift");
      else console.log("Assignment was not possible");
    } else {
      console.log("Shift recorded.");
    }

    console.log("");
    return true;
  }

  if (choice === "4") {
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

  if (choice === "5") return false;

  console.log("Invalid choice. Please enter a number from 1 to 5.");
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
