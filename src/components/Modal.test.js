import { useState } from "react";
import Modal, { ModalActions } from "./Modal";
import { buttonByText, cleanup, click, dialog, keyDown, render } from "../testUtils";

afterEach(cleanup);

function Harness({ busy = false, onClose = () => {}, markFirstField = true }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" id="opener" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && (
        <Modal
          title="Sample dialog"
          busy={busy}
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        >
          <input aria-label="first" data-autofocus={markFirstField ? "" : undefined} />
          <input aria-label="second" />
          <ModalActions>
            <button type="button">Last</button>
          </ModalActions>
        </Modal>
      )}
    </>
  );
}

const openDialog = (props) => {
  render(<Harness {...props} />);
  const opener = document.getElementById("opener");
  opener.focus();
  click(opener);
  return opener;
};

describe("Modal", () => {
  it("is a modal dialog named by its title", () => {
    openDialog();
    const box = dialog();
    expect(box.getAttribute("aria-modal")).toBe("true");
    expect(document.getElementById(box.getAttribute("aria-labelledby")).textContent).toBe("Sample dialog");
  });

  it("puts focus on the element marked data-autofocus, and gives it back to the opener on close", () => {
    const opener = openDialog();
    expect(document.activeElement.getAttribute("aria-label")).toBe("first");
    keyDown("Escape");
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("puts focus on the box itself when nothing is marked, so its name is read out", () => {
    openDialog({ markFirstField: false });
    expect(document.activeElement).toBe(dialog());
  });

  it("closes with Esc, and with the close button", () => {
    const onClose = jest.fn();
    openDialog({ onClose });
    click(buttonByText("×"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
  });

  it("ignores Esc and disables the close button while busy (a save is running)", () => {
    const onClose = jest.fn();
    openDialog({ busy: true, onClose });
    keyDown("Escape");
    expect(onClose).not.toHaveBeenCalled();
    expect(dialog()).not.toBeNull();
    expect(buttonByText("×").disabled).toBe(true);
  });

  it("keeps Tab inside the box: last goes to first, and Shift+Tab goes the other way", () => {
    openDialog();
    const last = buttonByText("Last");
    const first = dialog().querySelector(".modal-close");
    last.focus();
    keyDown("Tab");
    expect(document.activeElement).toBe(first);
    keyDown("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("pulls focus back in when it is somewhere outside the box", () => {
    const opener = openDialog();
    opener.focus();
    keyDown("Tab");
    expect(dialog().contains(document.activeElement)).toBe(true);
  });

  it("locks the page behind it while open and unlocks it after", () => {
    openDialog();
    expect(document.body.classList.contains("modal-open")).toBe(true);
    expect(document.getElementById("root").inert).toBe(true);
    keyDown("Escape");
    expect(document.body.classList.contains("modal-open")).toBe(false);
    expect(document.getElementById("root").inert).toBe(false);
  });
});
