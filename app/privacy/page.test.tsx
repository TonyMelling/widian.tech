import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { missingPrivacyFacts } from "@/lib/site-config";
import PrivacyPage, { metadata } from "./page";

describe("PrivacyPage", () => {
  it("describes only processing that exists, including where form enquiries go", () => {
    render(<PrivacyPage />);
    expect(screen.getByText(/has no accounts, sign-up forms, analytics or advertising/)).toBeInTheDocument();
    expect(screen.getByText(/go to Mycel, the customer-relationship system/)).toHaveTextContent("Supabase in London");
    expect(screen.getAllByRole("link", { name: "Book a Demo" }).length).toBeGreaterThan(0);
  });

  it("names the confirmed data controller and invents no company details", () => {
    render(<PrivacyPage />);
    expect(screen.getAllByText("Widian Tech Ltd")[0].tagName).toBe("STRONG");
    expect(screen.queryByText("Required before publication")).not.toBeInTheDocument();
    expect(screen.queryByText(/Company number|Registered office/)).not.toBeInTheDocument();
  });

  it("is indexed once approved, and uses the privacy mailbox", () => {
    expect(metadata.robots).toMatchObject({ index: true });
    render(<PrivacyPage />);
    expect(screen.getByText(/Version 1\.0/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "info@widian.tech" })[0]).toHaveAttribute("href", "mailto:info@widian.tech");
  });

  it("states the right to complain to Widian and to the ICO", () => {
    render(<PrivacyPage />);
    expect(screen.getByText(/acknowledge a complaint within 30 days/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ico\.org\.uk/ })).toHaveAttribute("href", "https://ico.org.uk/make-a-complaint/");
    expect(screen.getByRole("link", { name: "Cookie Notice" })).toHaveAttribute("href", "/cookies");
  });
});

describe("missingPrivacyFacts", () => {
  const base = {
    controllerName: null,
    registeredAddress: null,
    companyNumber: null,
    privacyEmail: null,
    contactEmail: null,
    supportEmail: null,
    securityEmail: null,
    privacyWordingApproved: false,
  };
  const ready = { ...base, controllerName: "X", privacyEmail: "p@example.com", privacyWordingApproved: true };

  it("is empty only when the controller, privacy email and wording approval are all supplied", () => {
    expect(missingPrivacyFacts(base)).toHaveLength(3);
    expect(missingPrivacyFacts({ ...ready, privacyWordingApproved: false })).toHaveLength(1);
    expect(missingPrivacyFacts(ready)).toEqual([]);
  });

  it("requires the address and company number together", () => {
    const facts = { ...ready, companyNumber: "123" };
    expect(missingPrivacyFacts(facts)).toHaveLength(1);
    expect(missingPrivacyFacts({ ...facts, registeredAddress: "1 High Street" })).toEqual([]);
  });
});
