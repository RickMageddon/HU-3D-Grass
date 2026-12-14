import { describe, expect, it } from "vitest";
import { validateNewTask } from "./AddTaskDialog";

const stl = new File(["x"], "kubus.STL");

describe("validateNewTask", () => {
    it("accepts a complete form", () => {
        expect(validateNewTask(stl, "2", "3")).toEqual({});
    });

    it("requires a file, a printer and a quantity", () => {
        expect(Object.keys(validateNewTask(null, "", ""))).toEqual(["file", "printer", "quantity"]);
    });

    it("rejects unsupported file types", () => {
        expect(validateNewTask(new File(["x"], "foto.png"), "2", "1").file).toBeDefined();
    });

    it.each(["0", "-1", "1.5", "abc"])("rejects quantity %s", (quantity) => {
        expect(validateNewTask(stl, "2", quantity).quantity).toBeDefined();
    });
});
