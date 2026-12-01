// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DealFlags, DealStatusBadge } from "./DealStatusBadge";

describe("deal status", () => {
  it("is a word and an icon, never colour alone", () => {
    const { container } = render(<DealStatusBadge status="won" />);
    expect(screen.getByText("Won")).toBeTruthy();
    expect(container.querySelector("svg")).toBeTruthy();
  });
  it("marks overdue and stuck deals in words", () => {
    render(<DealFlags overdue stuck />);
    expect(screen.getByText("Overdue")).toBeTruthy();
    expect(screen.getByText("Stuck")).toBeTruthy();
  });
  it("shows nothing for a deal on track", () => {
    const { container } = render(<DealFlags />);
    expect(container.textContent).toBe("");
  });
});
