/**
 * Simple JSON array file helpers.
 *
 * @module storage
 */
import { readFile, writeFile } from "fs/promises";

/**
 * Read a JSON file and parse it as an array.
 *
 * @param {string} filePath - Path to the JSON file to read.
 * @returns {Promise<Array>} Resolves to the parsed array from the file.
 * @throws {Error} If the file does not contain a JSON array or if parsing fails.
 */
export async function readJsonArray(filePath) {
    const raw = await readFile(filePath, "utf-8");
    const data = JSON.parse(raw);

    if (!Array.isArray(data)) {
        throw new Error(`${filePath} must contain a JSON array`);
    }
    return data;
}

/**
 * Write an array to a JSON file (pretty-printed with 2-space indentation).
 *
 * @param {string} filePath - Path to the JSON file to write.
 * @param {Array} array - The array to write to the file.
 * @returns {Promise<void>} Resolves when the file has been successfully written.
 * @throws {Error} If `array` is not an Array or if writing fails.
 */
export async function writeJsonArray(filePath, array) {
    if (!Array.isArray(array)) {
        throw new Error(`writeJsonArray expected an array for ${filePath}`);
    }
    await writeFile(filePath, JSON.stringify(array, null, 2), "utf-8");
}

