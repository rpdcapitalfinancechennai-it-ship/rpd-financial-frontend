import { MemoryRouter, useLocation } from "react-router-dom";
import Header from "./Header";
import { buttonByText, cleanup, click, failOnConsoleProblems, fakeToken, render } from "../testUtils";

afterEach(() => {
  cleanup();
  localStorage.clear();
});
failOnConsoleProblems();

function Where() {
  return <p id="where">{useLocation().pathname}</p>;
}

const renderHeader = () =>
  render(
    <MemoryRouter initialEntries={["/report"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Header />
      <Where />
    </MemoryRouter>
  );

describe("Header: logout", () => {
  it("shows the staff menu and Logout while signed in", () => {
    localStorage.setItem("token", fakeToken());
    renderHeader();

    expect(buttonByText("Logout")).toBeDefined();
    expect(document.body.textContent).toContain("Report");
  });

  it("ends the session (the token is forgotten and the guards are told) and goes to the sign-in page", () => {
    localStorage.setItem("token", fakeToken());
    const heard = jest.fn();
    window.addEventListener("auth-changed", heard);
    renderHeader();

    click(buttonByText("Logout"));
    window.removeEventListener("auth-changed", heard);

    expect(localStorage.getItem("token")).toBeNull();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(document.getElementById("where").textContent).toBe("/login");
    expect(buttonByText("Logout")).toBeUndefined(); // the header is back to the public menu
  });
});
