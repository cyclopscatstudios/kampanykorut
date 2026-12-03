import { fireEvent, render } from "@testing-library/react";
import { Dialog } from "./Dialog";

describe("Dialog", () => {
  it("ignores Escape while closed", () => {
    const onClose = vi.fn();
    render(
      <Dialog open={false} onClose={onClose}>
        body
      </Dialog>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes on Escape while open", () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose}>
        body
      </Dialog>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
