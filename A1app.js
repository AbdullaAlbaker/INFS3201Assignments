/**
 * Command-line UI for ScheduleManager.
 *
 * @module app
 */
import promptSync from "prompt-sync";
import { ScheduleManager } from "./scheduler.js";

const prompt = promptSync({ sigint: true });

const service = new ScheduleManager({
    employeesPath: "./employees.json",
    shiftsPath: "./shifts.json",
    assignmentsPath: "./assignments.json",
});

/**
 * Print the interactive menu to stdout.
 */
function showMenu() {
    console.log("1. Show all employees");
    console.log("2. Add new employee");
    console.log("3. Assign employee to shift");
    console.log("4. View employee schedule");
    console.log("5. Exit");
}

/**
 * Repeat a character `n` times.
 *
 * @param {string} ch - Character to repeat.
 * @param {number} n - Number of repetitions.
 * @returns {string}
 */
function repeatChar(ch, n) {
    let out = "";
    for (let i = 0; i < n; i++) out += ch;
    return out;
}

/**
 * Pad a string on the right with spaces to a given width.
 *
 * @param {string} str - Input string.
 * @param {number} width - Desired width.
 * @returns {string}
 */
function padRight(str, width) {
    const s = String(str);
    if (s.length >= width) return s;
    return s + repeatChar(" ", width - s.length);
}

/**
 * Render a table of employees to stdout.
 *
 * @param {Array} employees - Array of employee objects.
 */
function printEmployeesTable(employees) {
    let maxNameLen = 0;
    for (let i = 0; i < employees.length; i++) {
        const e = employees[i];
        const name = e && e.name != null ? String(e.name) : "";
        if (name.length > maxNameLen) maxNameLen = name.length;
    }
    let nameWidth = maxNameLen;
    if (nameWidth < 19) nameWidth = 19;

    console.log("Employee ID " + padRight("Name", nameWidth) + " Phone");
    console.log("----------- " + repeatChar("-", nameWidth) + " ---------");

    for (let i = 0; i < employees.length; i++) {
        const e = employees[i];
        const id = e && e.employeeId != null ? e.employeeId : "";
        const name = e && e.name != null ? e.name : "";
        const phone = e && e.phone != null ? e.phone : "";
        console.log(padRight(id, 11) + " " + padRight(name, nameWidth) + " " + phone);
    }
} 

/**
 * Handle a single menu choice.
 *
 * @param {string} choice - The user's menu choice.
 * @returns {Promise<boolean>} Whether the app should continue running.
 */
async function handleChoice(choice) {
    if (choice === "1") {
        const employees = await service.listEmployees();
        printEmployeesTable(employees);
        return true;
    }

    if (choice === "2") {
        const name = prompt("Enter employee name: ");
        const phone = prompt("Enter phone number: ");
        await service.addEmployee(name, phone);
        console.log("Employee added...");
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
            console.log("Shift Recorded");
        }

        return true;
    }

    if (choice === "4") {
        const employeeId = prompt("Enter employee ID: ").trim();

        const data = await service.getEmployeeScheduleCsvRows(employeeId);

        console.log("date,startTime,endTime");
        for (let i = 0; i < data.rows.length; i++) {
            console.log(data.rows[i]);
        }

        return true;
    }

    if (choice === "5") {
        return false;
    }

    console.log("Invalid choice. Please enter a number from 1 to 5.");
    return true;
}

/**
 * Application main loop.
 */
async function main() {
    while (true) {
        showMenu();
        const choice = prompt("What is your choice> ").trim();

        try {
            const keepGoing = await handleChoice(choice);
            console.log("");
            if (!keepGoing) break;
        } catch (err) {
            console.log("Error: " + err.message);
            console.log("");
        }
    }

    console.log("Goodbye!");
}

main();



