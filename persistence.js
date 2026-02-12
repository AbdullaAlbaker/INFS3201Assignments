/**
 * Persistence layer: file storage + query-style accessors.
 * NO console I/O here.
 */

const fs = require('fs/promises')


async function readJsonArray(filePath) {            // reads a JSON array from file
    const raw = await fs.readFile(filePath, "utf-8");
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error(`${filePath} must contain a JSON array`);
    return data;
  }

async function writeJsonArray(filePath, array) {        // writes a JSON array to file
    if (!Array.isArray(array)) throw new Error(`write expected array for ${filePath}`);
    await fs.writeFile(filePath, JSON.stringify(array, null, 2), "utf-8");
  }

// -------- Employees --------
async function listEmployees(employeesPath) {   // returns array of employee objects (empty array if none)
return await readJsonArray(employeesPath);
}


async function findEmployeeById(employeesPath, employeeId) {       // returns employee object or null
    const employees = await readJsonArray(employeesPath);
    for (let i = 0; i < employees.length; i++) {
      const E = employees[i];
      if (E && E.employeeId === employeeId) return E;
    }
    return null;
  }

async function insertEmployee(employeeObj) {        // adds new employee object to file
    const employees = await this.readJsonArray(this.employeesPath);
    employees[employees.length] = employeeObj;
    await this.writeJsonArray(this.employeesPath, employees);
  }


// -------- Shifts --------
async function findShiftById(shiftId) {    // returns shift object OR null
  const shifts = await this.readJsonArray(this.shiftsPath);
  for (let i = 0; i < shifts.length; i++) {
    const s = shifts[i];
    if (s && s.shiftId === shiftId) return s;
  }
  return null;
}


// -------- Assignments --------
async function assignmentExists(employeeId, shiftId) {  // returns true if that employee is already assigned to that shift
  const assignments = await this.readJsonArray(this.assignmentsPath);
  for (let i = 0; i < assignments.length; i++) {
    const a = assignments[i];
    if (a && a.employeeId === employeeId && a.shiftId === shiftId) return true;
  }
  return false;
}

async function insertAssignment(employeeId, shiftId) { // adds new assignment to file
  const assignments = await this.readJsonArray(this.assignmentsPath);
  assignments[assignments.length] = { employeeId: employeeId, shiftId: shiftId };
  await this.writeJsonArray(this.assignmentsPath, assignments);
}

async function listShiftsForEmployee(employeeId) { // returns array of shift objects for that employee; empty array if none
                                                  // Query-style “join”: only returns shifts for that employee.
  const assignments = await this.readJsonArray(this.assignmentsPath);
  const shifts = await this.readJsonArray(this.shiftsPath);

  const result = [];
  for (let i = 0; i < assignments.length; i++) {
    const a = assignments[i];
    if (a && a.employeeId === employeeId) {
      // find that shift
      let foundShift = null;
      for (let j = 0; j < shifts.length; j++) {
        if (shifts[j] && shifts[j].shiftId === a.shiftId) {
          foundShift = shifts[j];
          break;
        }
      }
      if (foundShift) result[result.length] = foundShift;
    }
  }
  return result;
}
export default Persistence;
