import FormField from "./FormField";
import { cleanup, failOnConsoleProblems, render, type } from "../testUtils";

afterEach(cleanup);
failOnConsoleProblems();

const label = () => document.querySelector("label");
const box = () => document.getElementById(label().htmlFor);

describe("FormField", () => {
  it("links its label to the box, so the box is named by the label", () => {
    render(<FormField label="Closure Date" type="date" />);

    expect(label().textContent).toBe("Closure Date");
    expect(box().tagName).toBe("INPUT");
    expect(box().type).toBe("date");
  });

  it("marks a required box for screen readers, and shows a mark that screen readers skip", () => {
    render(<FormField label="Closure Date" required />);

    expect(box().getAttribute("aria-required")).toBe("true");
    const mark = label().querySelector(".required-mark");
    expect(mark.textContent.trim()).toBe("*");
    expect(mark.getAttribute("aria-hidden")).toBe("true");
  });

  it("has no required mark when the box is optional", () => {
    render(<FormField label="Address" />);

    expect(box().getAttribute("aria-required")).toBeNull();
    expect(document.querySelector(".required-mark")).toBeNull();
  });

  it("links the hint and the error to the box, so both are read out with it", () => {
    render(<FormField label="Address" hint="Optional. Printed on the certificate." error="The address is too long." />);

    const hint = document.querySelector(".field-hint");
    const error = document.querySelector(".error");
    expect(hint.textContent).toBe("Optional. Printed on the certificate.");
    expect(error.textContent).toBe("The address is too long.");
    expect(box().getAttribute("aria-invalid")).toBe("true");
    expect(box().getAttribute("aria-describedby")).toBe(`${hint.id} ${error.id}`);
  });

  it("shows no error markup, and does not call the box invalid, when there is no error", () => {
    render(<FormField label="Address" hint="Optional." />);

    expect(document.querySelector(".error")).toBeNull();
    expect(box().getAttribute("aria-invalid")).toBeNull();
    expect(box().getAttribute("aria-describedby")).toBe(document.querySelector(".field-hint").id);
  });

  it("can be a text area, and passes its other properties on to the box", () => {
    render(<FormField label="Address" as="textarea" rows={2} maxLength={250} />);

    expect(box().tagName).toBe("TEXTAREA");
    expect(box().rows).toBe(2);
    expect(box().maxLength).toBe(250);
  });

  it("marks the box that a dialog should focus first, only when asked", () => {
    render(<FormField label="Closure Date" autoFocus />);
    expect(box().hasAttribute("data-autofocus")).toBe(true);
    cleanup();

    render(<FormField label="Closure Date" />);
    expect(box().hasAttribute("data-autofocus")).toBe(false);
  });

  it("tells its owner what is typed", () => {
    const typed = [];
    render(<FormField label="Closure / Maturity Amount (₹)" value="" onChange={(event) => typed.push(event.target.value)} />);

    type(box(), "115000");
    expect(typed).toEqual(["115000"]);
  });
});
