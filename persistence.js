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
async function listEmployees(employeesPath) {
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



  