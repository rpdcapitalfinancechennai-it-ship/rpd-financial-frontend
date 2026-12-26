// Small helpers shared by the component tests (the project has no testing library; this uses React's own test tools).
import { act } from "react";
import { createRoot } from "react-dom/client";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted = [];

// Draws a component into the page. The container is called "root", like the real app's, because the dialog
// makes #root unreachable while it is open.
export function render(element) {
  const container = document.createElement("div");
  container.id = "root";
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  const view = {
    container,
    unmount() {
      act(() => root.unmount());
      container.remove();
    },
  };
  mounted.push(view);
  return view;
}

// Call after every test: removes what the test drew, so one test cannot disturb the next.
export function cleanup() {
  mounted.splice(0).forEach((view) => view.unmount());
  document.body.className = "";
}

export const click = (element) =>
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });

// Types into an input, textarea or select the way React expects (through the browser's own value setter).
export function type(element, value) {
  const prototype = {
    TEXTAREA: HTMLTextAreaElement.prototype,
    SELECT: HTMLSelectElement.prototype,
  }[element.tagName] || HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
  act(() => {
    element.dispatchEvent(new Event(element.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
}

export const keyDown = (key, options = {}) =>
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...options }));
  });

// Lets finished (mock) network replies run and React draw the result.
export const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

export const buttonByText = (text, root = document) =>
  [...root.querySelectorAll("button")].find((button) => button.textContent.trim() === text);

export const fieldByLabel = (text) => {
  const label = [...document.querySelectorAll("label")].find((item) =>
    item.textContent.replace("*", "").trim().startsWith(text)
  );
  return label ? document.getElementById(label.htmlFor) : null;
};

export const dialog = () => document.querySelector('[role="dialog"]');
