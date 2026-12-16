import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { checkEnquiry, DemoRequestForm } from "./DemoRequestForm";

const ENDPOINT = "https://mycel.example/api/forms/test";

function fill(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
}

afterEach(() => vi.unstubAllGlobals());

describe("DemoRequestForm", () => {
  it("lists what to fix and sends nothing when required details are missing", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<DemoRequestForm endpoint={ENDPOINT} contactEmail="info@widian.tech" />);
    fireEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your name.");
    expect(screen.getByLabelText(/^Work email/)).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the enquiry to Mycel and confirms only once it is saved", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<DemoRequestForm endpoint={ENDPOINT} contactEmail={null} />);
    fireEvent.click(screen.getByLabelText("Ask a question"));
    fill({ Name: "Sam Example", "Work email": "sam@example.co.uk", Organisation: "Example Homes", "Your question": "How does verification work?" });
    fireEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    await screen.findByText("Thank you. Your enquiry has been sent.");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(ENDPOINT);
    expect(JSON.parse(init.body)).toMatchObject({ name: "Sam Example", email: "sam@example.co.uk", organisation: "Example Homes", kind: "question", message: "How does verification work?", company_website: "" });
  });

  it("keeps what was typed and explains when Mycel rejects it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 422, json: async () => ({ fields: { email: "Please give a valid email address." } }) }));
    render(<DemoRequestForm endpoint={ENDPOINT} contactEmail={null} />);
    fill({ Name: "Sam", "Work email": "sam@example.co.uk", Organisation: "Example" });
    fireEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Please give a valid email address."));
    expect(screen.getByLabelText(/^Name/)).toHaveValue("Sam");
  });

  it("checks phone numbers and questions the same way Mycel does", () => {
    const ok = { name: "A", email: "a@b.co", organisation: "B" };
    expect(checkEnquiry(ok, "demo")).toEqual({});
    expect(checkEnquiry({ ...ok, phone: "call me" }, "demo")).toHaveProperty("phone");
    expect(checkEnquiry(ok, "question")).toHaveProperty("message");
  });
});
