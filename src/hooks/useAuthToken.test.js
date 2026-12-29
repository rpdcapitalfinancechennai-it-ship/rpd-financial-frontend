import { act } from "react";
import useAuthToken, { endSession, getValidToken } from "./useAuthToken";
import { cleanup, failOnConsoleProblems, fakeToken, render } from "../testUtils";

afterEach(() => {
  cleanup();
  localStorage.clear();
});
failOnConsoleProblems();

describe("getValidToken", () => {
  it("gives back a stored token that has not expired", () => {
    const token = fakeToken();
    localStorage.setItem("token", token);
    expect(getValidToken()).toBe(token);
    expect(localStorage.getItem("token")).toBe(token);
  });

  it("gives back nothing when nobody is signed in", () => {
    expect(getValidToken()).toBeNull();
  });

  it.each([
    ["has expired", () => fakeToken(-60)],
    ["cannot be read", () => "not-a-token"],
    ["has no expiry", () => ["header", btoa(JSON.stringify({})), "signature"].join(".")],
  ])("forgets a token that %s, so it is treated as signed out", (_name, makeToken) => {
    localStorage.setItem("token", makeToken());
    expect(getValidToken()).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });
});

describe("endSession", () => {
  it("forgets the token and tells every listener once", () => {
    localStorage.setItem("token", fakeToken());
    const heard = jest.fn();
    window.addEventListener("auth-changed", heard);

    endSession();
    window.removeEventListener("auth-changed", heard);

    expect(localStorage.getItem("token")).toBeNull();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("signs out everything that watches the token, such as the route guards", () => {
    localStorage.setItem("token", fakeToken());
    function Watcher() {
      return <p id="state">{useAuthToken() ? "signed in" : "signed out"}</p>;
    }
    render(<Watcher />);
    expect(document.getElementById("state").textContent).toBe("signed in");

    act(() => endSession());
    expect(document.getElementById("state").textContent).toBe("signed out");
  });
});
