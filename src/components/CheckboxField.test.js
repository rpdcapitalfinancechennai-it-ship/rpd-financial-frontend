import { useState } from "react";
import CheckboxField from "./CheckboxField";
import { cleanup, click, failOnConsoleProblems, render } from "../testUtils";

afterEach(cleanup);
failOnConsoleProblems();

// A tick box that keeps its own answer, the way a form does.
function Question(props) {
  const [checked, setChecked] = useState(false);
  return <CheckboxField label="I agree" checked={checked} onChange={(event) => setChecked(event.target.checked)} {...props} />;
}

const box = () => document.querySelector('input[type="checkbox"]');

describe("CheckboxField", () => {
  it("is a tick box named by its words, and ticks and unticks", () => {
    render(<Question />);

    expect(box().closest("label").textContent).toBe("I agree");
    expect(box().checked).toBe(false);
    click(box());
    expect(box().checked).toBe(true);
    click(box());
    expect(box().checked).toBe(false);
  });

  it("marks a required question for screen readers and for the eye, without a mark in its name", () => {
    render(<Question required />);

    expect(box().getAttribute("aria-required")).toBe("true");
    const mark = document.querySelector(".required-mark");
    expect(mark.textContent.trim()).toBe("*");
    expect(mark.getAttribute("aria-hidden")).toBe("true");
  });

  it("has no required mark when the answer is optional", () => {
    render(<Question />);

    expect(box().getAttribute("aria-required")).toBeNull();
    expect(document.querySelector(".required-mark")).toBeNull();
  });

  it("links its error message to the box, so it is read out with the box", () => {
    render(<Question error="Please tick the box." />);

    const message = document.querySelector(".error");
    expect(message.textContent).toBe("Please tick the box.");
    expect(box().getAttribute("aria-invalid")).toBe("true");
    expect(box().getAttribute("aria-describedby")).toBe(message.id);
  });

  it("shows no error markup when there is no error", () => {
    render(<Question />);

    expect(document.querySelector(".error")).toBeNull();
    expect(box().getAttribute("aria-invalid")).toBeNull();
    expect(box().getAttribute("aria-describedby")).toBeNull();
  });

  it("passes other properties on to the box", () => {
    render(<Question disabled />);
    expect(box().disabled).toBe(true);
  });
});
